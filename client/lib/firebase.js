import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export function isFirebaseClientConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

export function getFirebaseAuth() {
  if (typeof window === "undefined" || !isFirebaseClientConfigured()) {
    return null;
  }
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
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
