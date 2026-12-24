"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Lock, KeyRound, QrCode } from "lucide-react";
import { adminFetch, getAdminSession, setAdminSession } from "@/lib/adminApi";

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");

  const [stage, setStage] = useState("credentials"); // credentials | 2fa_setup | 2fa_verify
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tempToken, setTempToken] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [manualSecret, setManualSecret] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const { token } = getAdminSession();
    if (token) {
      router.replace("/admin");
    }
  }, [router]);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await adminFetch(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email, password }),
        },
        { auth: false }
      );

      setTempToken(data.tempToken);
      if (data.status === "2FA_SETUP_REQUIRED") {
        setQrDataUrl(data.qrDataUrl || "");
        setManualSecret(data.manualSecret || "");
        setStage("2fa_setup");
      } else {
        setStage("2fa_verify");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleTwoFactorSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint =
        stage === "2fa_setup" ? "/auth/2fa/confirm-setup" : "/auth/2fa/verify";
      const data = await adminFetch(
        endpoint,
        {
          method: "POST",
          body: JSON.stringify({ tempToken, code }),
        },
        { auth: false }
      );

      setAdminSession({ token: data.accessToken, admin: data.admin });
      router.replace("/admin");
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
      const data = await adminFetch(
        "/auth/dev-demo-login",
        { method: "POST" },
        { auth: false }
      );
      setAdminSession({ token: data.accessToken, admin: data.admin });
      router.replace("/admin");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">MicroSave Admin</h1>
            <p className="text-xs text-slate-400">
              Email + Password + Google Authenticator 2FA
            </p>
          </div>
        </div>

        {reason === "timeout" && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            Session timed out due to inactivity. Please log in again.
          </div>
        )}
        {reason === "expired" && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            Your admin session expired. Please authenticate again.
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200">
            {error}
          </div>
        )}

        {stage === "credentials" ? (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Admin Email
              </label>
              <input
                type="email"
                required
                placeholder="admin@microsave.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-3 pl-9 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {loading ? "Checking credentials..." : "Continue to 2FA"}
            </button>

            {(process.env.NODE_ENV !== "production" ||
              process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true") && (
              <div className="border-t border-slate-800 pt-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleDevDemoLogin}
                  className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-60"
                >
                  ⚡ 1-Click Dev Demo Login (Preview Admin Panel)
                </button>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleTwoFactorSubmit} className="mt-6 space-y-4">
            {stage === "2fa_setup" && (
              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <QrCode className="h-4 w-4" />
                  Scan with Google Authenticator
                </div>
                {qrDataUrl && (
                  <Image
                    src={qrDataUrl}
                    alt="Google Authenticator QR Code"
                    width={176}
                    height={176}
                    unoptimized
                    className="mx-auto h-44 w-44 rounded-lg bg-white p-2"
                  />
                )}
                <div className="text-[11px] text-slate-400">
                  Manual secret:{" "}
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-emerald-300">
                    {manualSecret}
                  </code>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                6-Digit Google Authenticator Code
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-3 pl-9 font-mono text-sm tracking-widest text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {loading
                ? "Verifying code..."
                : stage === "2fa_setup"
                ? "Enable 2FA & Sign In"
                : "Verify & Sign In"}
            </button>

            <button
              type="button"
              onClick={() => {
                setStage("credentials");
                setCode("");
                setError("");
              }}
              className="w-full text-center text-xs text-slate-400 hover:text-slate-200"
            >
              Back to email & password
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
          Loading admin login...
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}
