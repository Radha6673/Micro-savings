import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  deleteToken,
  getMessaging,
  getToken,
  isSupported,
  onMessage,
} from "firebase/messaging";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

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

export function mapFirebaseAuthError(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/invalid-phone-number":
      return "Please enter a valid 10-digit Indian mobile number.";
    case "auth/invalid-verification-code":
      return "Invalid 6-digit OTP. Please check and try again.";
    case "auth/code-expired":
      return "OTP has expired. Please request a new OTP.";
    case "auth/too-many-requests":
      return "Too many OTP attempts. Please wait a few minutes and try again.";
    case "auth/captcha-check-failed":
      return "Security check failed. Please refresh and try again.";
    case "auth/billing-not-enabled":
      return "Firebase Phone Auth requires the Blaze plan in Firebase Console.";
    case "auth/operation-not-allowed":
      return "Phone sign-in is not enabled in Firebase Authentication.";
    case "auth/unauthorized-domain":
      return "This domain is not listed in Firebase Authorized Domains.";
    default:
      return err?.message || "Authentication failed. Please try again.";
  }
}
