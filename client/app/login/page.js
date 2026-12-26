"use client";

import Link from "next/link";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";
import {
  Smartphone,
  KeyRound,
  ArrowRight,
  RotateCcw,
  Mail,
  CheckCircle2,
} from "lucide-react";
import { apiFetch, getTokens, setStoredUser, setTokens } from "@/lib/api";
import { trackGaEvent } from "@/lib/gtag";
import {
  checkIsEmailSignInLink,
  completePasswordlessEmailSignIn,
  consumeGoogleRedirect,
  getFirebaseAuth,
  isFirebaseClientConfigured,
  mapFirebaseAuthError,
  normalizeIndianPhoneForFirebase,
  sendPasswordlessEmailLink,
  signInWithGoogle,
} from "@/lib/firebase";

const ENABLE_FIREBASE_PHONE_OTP =
  process.env.NEXT_PUBLIC_ENABLE_PHONE_OTP === "true";

export default function LoginPage() {
  const router = useRouter();
  const useFirebaseAuth = isFirebaseClientConfigured();
  const showPhoneTab = !useFirebaseAuth || ENABLE_FIREBASE_PHONE_OTP;

  const [authTab, setAuthTab] = useState(useFirebaseAuth ? "email" : "phone");
  const [step, setStep] = useState("phone"); // phone | otp
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const [email, setEmail] = useState("");
  const [emailLinkSent, setEmailLinkSent] = useState(false);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const recaptchaRef = useRef(null);
  const confirmationResultRef = useRef(null);
  const handledCallbackRef = useRef(false);
  const nameRef = useRef("");
  nameRef.current = name;

  const clearRecaptcha = useCallback(() => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore cleanup errors from unmounted widgets
      }
      recaptchaRef.current = null;
    }
  }, []);

  const persistAndRedirect = useCallback(
    async (data, method = "email_or_google") => {
      setTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      setStoredUser(data.user);
      trackGaEvent(data.user?.isNew ? "sign_up" : "login", { method });

      if (typeof window !== "undefined") {
        const pendingRef = window.sessionStorage.getItem("microsave_pending_ref");
        if (pendingRef) {
          window.sessionStorage.removeItem("microsave_pending_ref");
          try {
            await apiFetch("/referrals/apply", {
              method: "POST",
              body: JSON.stringify({ code: pendingRef }),
            });
          } catch {
            // Non-blocking if invalid/already applied
          }
        }
      }

      router.replace(data.user?.isNew ? "/onboarding" : "/dashboard");
    },
    [router]
  );

  const completeFirebaseSession = useCallback(
    async ({ idToken, displayName = "", method = "firebase" }) => {
      const payload = { idToken };
      const chosenName = nameRef.current.trim() || displayName;
      if (chosenName) {
        payload.name = chosenName;
      }
      const data = await apiFetch(
        "/auth/firebase",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: false }
      );
      await persistAndRedirect(data, method);
    },
    [persistAndRedirect]
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      const refParam = new URLSearchParams(window.location.search).get("ref");
      if (refParam && refParam.trim()) {
        window.sessionStorage.setItem(
          "microsave_pending_ref",
          refParam.trim().toUpperCase()
        );
      }
    }
    const { accessToken } = getTokens();
    if (accessToken) {
      router.replace("/dashboard");
      return;
    }

    if (!useFirebaseAuth || handledCallbackRef.current) return;
    handledCallbackRef.current = true;

    // Handle Passwordless Email Link callback or Google redirect callback once on mount
    let cancelled = false;
    async function checkCallbacks() {
      try {
        if (checkIsEmailSignInLink()) {
          setLoading(true);
          const res = await completePasswordlessEmailSignIn();
          if (cancelled) return;
          if (res.needsEmailConfirmation) {
            setAuthTab("email");
            setNeedsEmailConfirm(true);
            return;
          }
          if (res.idToken) {
            await completeFirebaseSession({
              idToken: res.idToken,
              displayName: res.name,
              method: "email_link",
            });
          }
          return;
        }

        const redirectRes = await consumeGoogleRedirect();
        if (!cancelled && redirectRes?.idToken) {
          setLoading(true);
          await completeFirebaseSession({
            idToken: redirectRes.idToken,
            displayName: redirectRes.name,
            method: "google",
          });
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    checkCallbacks();

    return () => {
      cancelled = true;
    };
  }, [completeFirebaseSession, router, useFirebaseAuth]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, [clearRecaptcha]);

  async function handleGoogleLogin() {
    setError("");
    setLoading(true);
    try {
      const res = await signInWithGoogle();
      if (res.redirected) return;
      await completeFirebaseSession({
        idToken: res.idToken,
        displayName: res.name,
        method: "google",
      });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  async function handleSendEmailLink(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (needsEmailConfirm) {
        const res = await completePasswordlessEmailSignIn(email);
        if (res.idToken) {
          await completeFirebaseSession({
            idToken: res.idToken,
            displayName: res.name,
            method: "email_link",
          });
        }
        return;
      }

      await sendPasswordlessEmailLink(email);
      setEmailLinkSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function dispatchOtp(targetPhone) {
    if (useFirebaseAuth && ENABLE_FIREBASE_PHONE_OTP) {
      const e164Phone = normalizeIndianPhoneForFirebase(targetPhone);
      if (!e164Phone) {
        throw new Error("Please enter a valid 10-digit Indian mobile number.");
      }

      const auth = getFirebaseAuth();
      if (!auth) {
        throw new Error("Firebase authentication is unavailable in this browser.");
      }

      clearRecaptcha();
      const verifier = new RecaptchaVerifier(auth, "recaptcha-container", {
        size: "invisible",
      });
      recaptchaRef.current = verifier;

      try {
        const confirmation = await signInWithPhoneNumber(auth, e164Phone, verifier);
        confirmationResultRef.current = confirmation;
        setNormalizedPhone(e164Phone);
        setDevOtp("");
        setResendCooldown(30);
        return;
      } catch (err) {
        clearRecaptcha();
        throw new Error(mapFirebaseAuthError(err));
      }
    }

    const data = await apiFetch(
      "/auth/send-otp",
      {
        method: "POST",
        body: JSON.stringify({ phone: targetPhone }),
      },
      { auth: false }
    );
    setNormalizedPhone(data.phone || targetPhone);
    setDevOtp(data.devOtp || "");
    setResendCooldown(data.resendAfterSec || 30);
  }

  async function handleSendOtp(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await dispatchOtp(phone);
      setStep("otp");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (resendCooldown > 0 || loading) return;
    setError("");
    setLoading(true);
    try {
      await dispatchOtp(normalizedPhone || phone);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (useFirebaseAuth && ENABLE_FIREBASE_PHONE_OTP) {
        if (!confirmationResultRef.current) {
          throw new Error("OTP session expired. Please request a new OTP.");
        }
        let idToken;
        try {
          const credential = await confirmationResultRef.current.confirm(otp.trim());
          idToken = await credential.user.getIdToken();
        } catch (err) {
          throw new Error(mapFirebaseAuthError(err));
        }

        await completeFirebaseSession({ idToken, method: "firebase_otp" });
        return;
      }

      const payload = { phone: normalizedPhone || phone, otp: otp.trim() };
      if (name.trim()) payload.name = name.trim();

      const data = await apiFetch(
        "/auth/verify-otp",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: false }
      );
      await persistAndRedirect(data, "otp_or_demo");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDevDemoLogin() {
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch(
        "/auth/dev-demo-login",
        { method: "POST" },
        { auth: false }
      );
      await persistAndRedirect(data, "demo");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B3C5D] text-base font-bold text-white">
              ₹
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#0B3C5D]">MicroSave</h1>
              <p className="text-xs text-[#5F6C7B]">Save small, build the habit</p>
            </div>
          </div>
          {useFirebaseAuth && (
            <span className="rounded-full bg-[#1B7F79]/10 px-2.5 py-1 text-[10px] font-semibold text-[#1B7F79]">
              Free Auth Active
            </span>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Primary 1-Click Google Sign-In when Firebase is configured */}
        {useFirebaseAuth && (
          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.225 1.16-3.25 0-6.01-2.19-6.995-5.14H1.01v3.14C3.03 21.17 7.19 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.005 14.01A7.22 7.22 0 0 1 4.62 12c0-.7.13-1.38.385-2.01V6.85H1.01A11.98 11.98 0 0 0 0 12c0 1.93.46 3.76 1.01 5.15l3.995-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.795 0 3.41.62 4.68 1.83l3.51-3.51C18.075 1.09 15.295 0 12 0 7.19 0 3.03 2.83 1.01 6.85l3.995 3.14c.985-2.95 3.745-5.24 6.995-5.24Z"
                />
              </svg>
              <span>{loading ? "Signing in..." : "Continue with Google"}</span>
            </button>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-2 text-[#5F6C7B]">
                  or continue with email
                </span>
              </div>
            </div>

            {showPhoneTab && (
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("email");
                    setError("");
                  }}
                  className={`min-h-[36px] rounded-lg py-1.5 transition ${
                    authTab === "email"
                      ? "bg-white text-[#0B3C5D] shadow-2xs"
                      : "text-[#5F6C7B]"
                  }`}
                >
                  Email Link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("phone");
                    setError("");
                  }}
                  className={`min-h-[36px] rounded-lg py-1.5 transition ${
                    authTab === "phone"
                      ? "bg-white text-[#0B3C5D] shadow-2xs"
                      : "text-[#5F6C7B]"
                  }`}
                >
                  Phone OTP
                </button>
              </div>
            )}
          </div>
        )}

        {/* Email Magic Link Tab (Firebase Spark Free) */}
        {useFirebaseAuth && authTab === "email" && (
          <form onSubmit={handleSendEmailLink} className="mt-4 space-y-4">
            {emailLinkSent ? (
              <div className="space-y-3 rounded-xl border border-[#1B7F79]/30 bg-[#1B7F79]/10 p-4 text-sm text-[#0B3C5D]">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-[#1B7F79]" />
                  <span>Sign-in link sent!</span>
                </div>
                <p className="text-xs text-[#5F6C7B]">
                  We sent a one-tap sign-in link to{" "}
                  <strong className="text-[#0B3C5D]">{email}</strong>. Open your
                  inbox (or Spam folder) and tap the link to log in automatically.
                </p>
                <button
                  type="button"
                  onClick={() => setEmailLinkSent(false)}
                  className="text-xs font-semibold text-[#1B7F79] hover:underline"
                >
                  Use another email address
                </button>
              </div>
            ) : (
              <>
                {needsEmailConfirm && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    Confirm your email address below to finish signing in with
                    your email link.
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Email Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm focus:border-[#1B7F79] focus:outline-none"
                    />
                  </div>
                </div>

                {!needsEmailConfirm && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700">
                      Your Name <span className="text-slate-400">(optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Aarav"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B7F79] py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  <span>
                    {loading
                      ? "Processing..."
                      : needsEmailConfirm
                        ? "Complete Sign-In"
                        : "Send Free Sign-In Link"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}
          </form>
        )}

        {/* Phone OTP Tab (Dev fallback or when NEXT_PUBLIC_ENABLE_PHONE_OTP=true) */}
        {(!useFirebaseAuth || (authTab === "phone" && showPhoneTab)) && (
          <>
            {step === "phone" ? (
              <form onSubmit={handleSendOtp} className="mt-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Mobile Number (India)
                  </label>
                  <div className="relative mt-1.5">
                    <Smartphone className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                    <input
                      type="tel"
                      required
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm focus:border-[#1B7F79] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Your Name <span className="text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Aarav"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B7F79] py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  <span>{loading ? "Sending OTP..." : "Send OTP"}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
                <div className="text-sm text-slate-600">
                  Enter the 6-digit OTP sent to{" "}
                  <span className="font-semibold text-slate-900">
                    {normalizedPhone}
                  </span>
                </div>

                {devOtp && (
                  <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
                    <span>
                      Dev OTP: <strong className="font-mono">{devOtp}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setOtp(devOtp)}
                      className="font-semibold underline"
                    >
                      Autofill
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    6-Digit OTP
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      placeholder="123456"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 font-mono text-sm tracking-widest focus:border-[#1B7F79] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] w-full rounded-xl bg-[#1B7F79] py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {loading ? "Verifying..." : "Verify & Continue"}
                </button>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || loading}
                    onClick={handleResendOtp}
                    className="inline-flex items-center gap-1 font-semibold text-[#1B7F79] hover:underline disabled:text-slate-400 disabled:no-underline"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {resendCooldown > 0
                      ? `Resend OTP in ${resendCooldown}s`
                      : "Resend OTP"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      clearRecaptcha();
                      confirmationResultRef.current = null;
                      setStep("phone");
                      setOtp("");
                      setError("");
                      setResendCooldown(0);
                    }}
                    className="font-medium text-slate-500 hover:text-slate-700"
                  >
                    Change mobile number
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {(process.env.NODE_ENV !== "production" ||
          process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true") && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={loading}
              onClick={handleDevDemoLogin}
              className="min-h-[40px] w-full rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
            >
              ⚡ 1-Click Dev Demo Login (Preview Dashboard)
            </button>
          </div>
        )}

        <p className="mt-5 border-t border-slate-100 pt-3 text-center text-[11px] text-[#5F6C7B]">
          By continuing, you agree to our{" "}
          <Link
            href="/trust"
            className="inline-flex min-h-[36px] items-center font-semibold text-[#0B3C5D] hover:underline"
          >
            Terms, Privacy & Safety Policy
          </Link>
          .
        </p>

        <div id="recaptcha-container" />
      </div>
    </main>
  );
}
