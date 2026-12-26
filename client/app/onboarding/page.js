"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { CheckCircle2, ArrowRight, Sparkles } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch, setStoredUser } from "@/lib/api";
import { formatINR } from "@/lib/format";
import { useLanguage } from "@/lib/i18n";

const TEMPLATES = [
  { key: "phone", label: "New Phone", amount: 15000 },
  { key: "bike", label: "Bike or Scooter", amount: 30000 },
  { key: "emergency", label: "Emergency Fund", amount: 5000 },
  { key: "trip", label: "Trip", amount: 8000 },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { setLanguage } = useLanguage();
  const [step, setStep] = useState(1);
  const [lang, setLangInput] = useState("en");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedTpl, setSelectedTpl] = useState(TEMPLATES[2]);
  const [reminderTime, setReminderTime] = useState("20:00");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSavePreferencesAndGoal() {
    setError("");
    setLoading(true);
    try {
      const profilePayload = {
        language: lang,
        reminder: { time: reminderTime, enabled: true },
      };
      if (name.trim().length >= 2) profilePayload.name = name.trim();
      if (phone.trim().length >= 10) profilePayload.phone = phone.trim();

      const meRes = await apiFetch("/me", {
        method: "PATCH",
        body: JSON.stringify(profilePayload),
      });
      setStoredUser(meRes.user);
      setLanguage(lang);

      const goalRes = await apiFetch("/goals", {
        method: "POST",
        body: JSON.stringify({
          title: selectedTpl.label,
          targetAmount: selectedTpl.amount,
          template: selectedTpl.key,
          isDefault: true,
        }),
      });

      await apiFetch("/savings/deposit", {
        method: "POST",
        body: JSON.stringify({
          amount: 10,
          goalId: goalRes.goal.id,
          idempotencyKey: `onboarding-${Date.now()}`,
        }),
      });

      confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
      setStep(5);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#5F6C7B]">
          <span>Welcome to MicroSave</span>
          <span>Step {Math.min(step, 4)} of 4</span>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-[#B42318]">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="mt-6 space-y-4">
            <h1 className="text-xl font-bold text-[#0B3C5D]">
              Choose your language / अपनी भाषा चुनें
            </h1>
            <div className="grid grid-cols-2 gap-3">
              {[
                { code: "en", label: "English" },
                { code: "hi", label: "हिंदी (Hindi)" },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLangInput(opt.code)}
                  className={`rounded-xl border py-4 text-sm font-bold transition ${
                    lang === opt.code
                      ? "border-[#1B7F79] bg-[#1B7F79]/10 text-[#1B7F79]"
                      : "border-slate-200 text-[#0B3C5D]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#1B7F79] py-2.5 text-sm font-semibold text-white"
            >
              Continue <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-4">
            <h1 className="text-xl font-bold text-[#0B3C5D]">
              What should we call you?
            </h1>
            <input
              type="text"
              placeholder="e.g. Aarav"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <div>
              <label className="block text-xs font-medium text-[#5F6C7B]">
                Mobile Number <span className="text-slate-400">(optional — for UPI &amp; KYC)</span>
              </label>
              <input
                type="tel"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-[#5F6C7B]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#1B7F79] py-2.5 text-sm font-semibold text-white"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-4">
            <h1 className="text-xl font-bold text-[#0B3C5D]">
              What are you saving for?
            </h1>
            <div className="space-y-2.5">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => setSelectedTpl(tpl)}
                  className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition ${
                    selectedTpl.key === tpl.key
                      ? "border-[#1B7F79] bg-[#1B7F79]/10"
                      : "border-slate-200"
                  }`}
                >
                  <span className="font-semibold text-[#0B3C5D]">{tpl.label}</span>
                  <span className="text-xs font-bold text-[#1B7F79]">
                    Suggested: {formatINR(tpl.amount)}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-[#5F6C7B]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#1B7F79] py-2.5 text-sm font-semibold text-white"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="mt-6 space-y-4">
            <h1 className="text-xl font-bold text-[#0B3C5D]">
              Pick a daily reminder & make your first ₹10 save
            </h1>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#5F6C7B]">
                Daily Reminder Time (IST)
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-[#5F6C7B]"
              >
                Back
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleSavePreferencesAndGoal}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#E3A008] py-2.5 text-sm font-bold text-[#0B3C5D] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {loading ? "Starting..." : "Create Goal & Save ₹10"}
              </button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="mt-6 space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#1B7F79]" />
            <h1 className="text-xl font-bold text-[#0B3C5D]">
              First step done! ₹10 saved
            </h1>
            <p className="text-sm text-[#5F6C7B]">
              You created &ldquo;{selectedTpl.label}&rdquo; and unlocked your first
              milestone.
            </p>
            <button
              type="button"
              onClick={() => router.replace("/dashboard")}
              className="w-full rounded-full bg-[#1B7F79] py-2.5 text-sm font-semibold text-white"
            >
              Go to Dashboard
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
