"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Smartphone, KeyRound, ArrowRight } from "lucide-react";
import { apiFetch, getTokens, setStoredUser, setTokens } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const { accessToken } = getTokens();
    if (accessToken) {
      router.replace("/dashboard");
    }
  }, [router]);

  async function handleSendOtp(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch(
        "/auth/send-otp",
        {
          method: "POST",
          body: JSON.stringify({ phone }),
        },
        { auth: false }
      );
      setNormalizedPhone(data.phone || phone);
      setDevOtp(data.devOtp || "");
      setStep("otp");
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
      const payload = { phone: normalizedPhone || phone, otp };
      if (name.trim()) payload.name = name.trim();

      const data = await apiFetch(
        "/auth/verify-otp",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: false }
      );

      setTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      setStoredUser(data.user);
      router.replace(data.user?.isNew ? "/onboarding" : "/dashboard");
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
      setTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      setStoredUser(data.user);
      router.replace(data.user?.isNew ? "/onboarding" : "/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-base font-bold text-white">
            ₹
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">MicroSave</h1>
            <p className="text-xs text-slate-500">Save small, build the habit</p>
          </div>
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
                  className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 text-sm focus:border-emerald-600 focus:outline-none"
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
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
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
                  className="w-full rounded-xl border border-slate-300 py-2.5 pr-3 pl-9 font-mono text-sm tracking-widest focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & Continue"}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("phone");
                setOtp("");
                setError("");
              }}
              className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              Change mobile number
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
