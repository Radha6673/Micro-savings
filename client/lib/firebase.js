import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  getRedirectResult,
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
} from "firebase/auth";
import {
  deleteToken,
  getMessaging,
  getToken,
  isSupported,
  onMessage,
} from "firebase/messaging";

function cleanEnv(value) {
  return String(value || "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/[\r\n\s]+/g, "");
}

const firebaseConfig = {
  apiKey: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
  authDomain: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
  storageBucket: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_APP_ID),
};

const VAPID_KEY = cleanEnv(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY);

export function isFirebaseClientConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

export function isPushClientConfigured() {
  return Boolean(isFirebaseClientConfigured() && VAPID_KEY);
}

export function getFirebaseApp() {
  if (typeof window === "undefined" || !isFirebaseClientConfigured()) {
    return null;
  }
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

export function getFirebaseAuth() {
  const app = getFirebaseApp();
  return app ? getAuth(app) : null;
}

export async function enableBrowserPush() {
  if (typeof window === "undefined") {
    throw new Error("Push notifications are only available in the browser.");
  }
  if (!isFirebaseClientConfigured()) {
    throw new Error("Firebase client configuration is missing.");
  }
  if (!VAPID_KEY) {
    throw new Error(
      "NEXT_PUBLIC_FIREBASE_VAPID_KEY is not configured yet."
    );
  }
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    throw new Error("This browser does not support web push notifications.");
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    throw new Error("Firebase Messaging is not supported in this browser.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      "Notification permission was not granted. Please allow notifications in your browser settings."
    );
  }

  const registration = await navigator.serviceWorker.register(
    "/firebase-messaging-sw.js"
  );
  const app = getFirebaseApp();
  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  });

  if (!token) {
    throw new Error("Could not obtain an FCM push token from the browser.");
  }

  return token;
}

export async function disableBrowserPush() {
  if (typeof window === "undefined" || !isFirebaseClientConfigured()) {
    return false;
  }
  const supported = await isSupported().catch(() => false);
  if (!supported) return false;
  const app = getFirebaseApp();
  if (!app) return false;
  try {
    const messaging = getMessaging(app);
    return await deleteToken(messaging);
  } catch {
    return false;
  }
}

export async function listenForegroundPush(callback) {
  if (typeof window === "undefined" || !isFirebaseClientConfigured()) {
    return () => {};
  }
  const supported = await isSupported().catch(() => false);
  if (!supported) return () => {};
  const app = getFirebaseApp();
  if (!app) return () => {};
  const messaging = getMessaging(app);
  return onMessage(messaging, callback);
}

export function normalizeIndianPhoneForFirebase(input) {
  if (typeof input !== "string") return null;
  let digits = input.replace(/[\s-]/g, "");

  if (digits.startsWith("+91")) {
    digits = digits.slice(3);
  } else if (digits.startsWith("91") && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length === 11) {
    digits = digits.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(digits)) {
    return null;
  }
  return `+91${digits}`;
}

export async function signInWithGoogle() {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase authentication is unavailable in this browser.");
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const result = await signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken();
    return {
      idToken,
      name: result.user.displayName || "",
      email: result.user.email || "",
    };
  } catch (err) {
    if (err?.code === "auth/popup-blocked") {
      throw new Error(
        "Popup was blocked by your browser. Please allow popups for this site and click Continue with Google again."
      );
    }
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function consumeGoogleRedirect() {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) return null;
    const idToken = await result.user.getIdToken();
    return {
      idToken,
      name: result.user.displayName || "",
      email: result.user.email || "",
    };
  } catch (err) {
    if (
      err?.code === "auth/user-cancelled" ||
      err?.code === "auth/redirect-cancelled-by-user"
    ) {
      return null;
    }
    throw new Error(mapFirebaseAuthError(err));
  }
}

const EMAIL_LINK_STORAGE_KEY = "microsave_email_for_signin";

export async function sendPasswordlessEmailLink(email) {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase authentication is unavailable in this browser.");
  }
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }
  const actionCodeSettings = {
    url: `${window.location.origin}/login`,
    handleCodeInApp: true,
  };
  try {
    await sendSignInLinkToEmail(auth, cleanEmail, actionCodeSettings);
    window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, cleanEmail);
    return { sent: true, email: cleanEmail };
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export function checkIsEmailSignInLink() {
  if (typeof window === "undefined") return false;
  const auth = getFirebaseAuth();
  if (!auth) return false;
  try {
    return isSignInWithEmailLink(auth, window.location.href);
  } catch {
    return false;
  }
}

export function getSavedEmailForSignIn() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(EMAIL_LINK_STORAGE_KEY) || "";
}

export async function completePasswordlessEmailSignIn(emailOverride) {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase authentication is unavailable in this browser.");
  }
  const email = String(
    emailOverride || getSavedEmailForSignIn() || ""
  )
    .trim()
    .toLowerCase();
  if (!email) {
    return { needsEmailConfirmation: true };
  }
  try {
    const result = await signInWithEmailLink(auth, email, window.location.href);
    window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
    const idToken = await result.user.getIdToken();
    return {
      idToken,
      name: result.user.displayName || "",
      email: result.user.email || email,
    };
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export function mapFirebaseAuthError(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/invalid-phone-number":
      return "Please enter a valid 10-digit Indian mobile number.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/invalid-verification-code":
      return "Invalid 6-digit OTP. Please check and try again.";
    case "auth/code-expired":
    case "auth/expired-action-code":
    case "auth/invalid-action-code":
      return "This sign-in link or OTP has expired. Please request a new one.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in popup was closed. Please try again.";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email using a different sign-in method.";
    case "auth/captcha-check-failed":
      return "Security check failed. Please refresh and try again.";
    case "auth/billing-not-enabled":
      return "Phone SMS requires Firebase Blaze billing. Please sign in free with Google or Email Link.";
    case "auth/operation-not-allowed":
      return "This sign-in method is not enabled in Firebase Authentication.";
    case "auth/unauthorized-domain":
      return "This domain is not listed in Firebase Authorized Domains.";
    default:
      return err?.message || "Authentication failed. Please try again.";
  }
}
