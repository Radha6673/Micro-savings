"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";
import { Smartphone, KeyRound, ArrowRight, RotateCcw } from "lucide-react";
import { apiFetch, getTokens, setStoredUser, setTokens } from "@/lib/api";
import { trackGaEvent } from "@/lib/gtag";
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
  mapFirebaseAuthError,
  normalizeIndianPhoneForFirebase,
} from "@/lib/firebase";

export default function LoginPage() {
  const router = useRouter();
  const useFirebaseAuth = isFirebaseClientConfigured();

  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const recaptchaRef = useRef(null);
  const confirmationResultRef = useRef(null);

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
    }
  }, [router]);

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
  }, []);

  function clearRecaptcha() {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore cleanup errors from unmounted widgets
      }
      recaptchaRef.current = null;
    }
  }

  async function persistAndRedirect(data) {
    setTokens({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    setStoredUser(data.user);
    trackGaEvent(data.user?.isNew ? "sign_up" : "login", {
      method: useFirebaseAuth ? "firebase_otp" : "otp_or_demo",
    });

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
  }

  async function dispatchOtp(targetPhone) {
    if (useFirebaseAuth) {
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
      if (useFirebaseAuth) {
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

        const payload = { idToken };
        if (name.trim()) payload.name = name.trim();

        const data = await apiFetch(
          "/auth/firebase",
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
          { auth: false }
        );
        await persistAndRedirect(data);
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
      await persistAndRedirect(data);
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
      await persistAndRedirect(data);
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
              SMS OTP Active
            </span>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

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
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B7F79] py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              <span>{loading ? "Sending OTP..." : "Send OTP"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {(process.env.NODE_ENV !== "production" ||
              process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true") && (
                <div className="border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleDevDemoLogin}
                    className="w-full rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                  >
                    ⚡ 1-Click Dev Demo Login (Preview Dashboard)
                  </button>
                </div>
              )}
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
              className="w-full rounded-xl bg-[#1B7F79] py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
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

        <p className="mt-5 border-t border-slate-100 pt-3 text-center text-[11px] text-[#5F6C7B]">
          By continuing, you agree to our{" "}
          <Link href="/trust" className="inline-flex min-h-[36px] items-center font-semibold text-[#0B3C5D] hover:underline">
            Terms, Privacy & Safety Policy
          </Link>
          .
        </p>

        <div id="recaptcha-container" />
      </div>
    </main>
  );
}
