"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import confetti from "canvas-confetti";
import {
  CheckCircle2,
  Flame,
  Trophy,
  Coins,
  Sparkles,
  ArrowDownLeft,
  QrCode,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import RoundupsPanel from "@/components/RoundupsPanel";
import WithdrawPanel from "@/components/WithdrawPanel";
import UpiMandatesPanel from "@/components/UpiMandatesPanel";
import { apiFetch } from "@/lib/api";
import { trackGaEvent } from "@/lib/gtag";
import { formatINR } from "@/lib/format";

const PRESETS = [10, 20, 50, 100];

function QuickSaveContent() {
  const searchParams = useSearchParams();
  const initialGoalId = searchParams.get("goalId") || "";
  const tabParam = searchParams.get("tab");
  const initialTab =
    tabParam === "roundups"
      ? "roundups"
      : tabParam === "withdraw"
        ? "withdraw"
        : tabParam === "upi"
          ? "upi"
          : "quick";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [goals, setGoals] = useState([]);
  const [selectedGoalId, setSelectedGoalId] = useState(initialGoalId);
  const [amount, setAmount] = useState(20);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function refreshGoals() {
    try {
      const data = await apiFetch("/goals?status=active");
      setGoals(data.goals || []);
    } catch {
      // Optional goal list
    }
  }

  useEffect(() => {
    refreshGoals();
  }, []);

  async function handleDeposit(depositAmount) {
    const numeric = Number(depositAmount);
    if (!numeric || numeric <= 0) {
      setError("Please enter an amount greater than ₹0");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const payload = {
        amount: numeric,
        idempotencyKey:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`,
      };
      if (selectedGoalId) payload.goalId = selectedGoalId;

      const data = await apiFetch("/savings/deposit", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setResult(data);
      trackGaEvent("save_completed", {
        currency: "INR",
        value: numeric,
        method: "quick_save",
      });
      confetti({
        particleCount: data.newlyUnlocked?.length ? 110 : 55,
        spread: 70,
        origin: { y: 0.65 },
      });

      const updatedGoals = await apiFetch("/goals?status=active");
      setGoals(updatedGoals.goals || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B3C5D]">Save & Round-Ups</h1>
          <p className="text-sm text-[#5F6C7B]">
            Quick-save manually or turn everyday spends into automatic round-ups.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab("quick")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "quick"
                ? "bg-[#0B3C5D] text-white"
                : "text-[#5F6C7B] hover:text-[#0B3C5D]"
            }`}
          >
            <Coins className="h-3.5 w-3.5" />
            Quick Save
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("roundups")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "roundups"
                ? "bg-[#1B7F79] text-white"
                : "text-[#5F6C7B] hover:text-[#0B3C5D]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Round-Ups
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("upi")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "upi"
                ? "bg-[#1B7F79] text-white"
                : "text-[#5F6C7B] hover:text-[#0B3C5D]"
            }`}
          >
            <QrCode className="h-3.5 w-3.5" />
            UPI & AutoPay
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("withdraw")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "withdraw"
                ? "bg-[#0B3C5D] text-white"
                : "text-[#5F6C7B] hover:text-[#0B3C5D]"
            }`}
          >
            <ArrowDownLeft className="h-3.5 w-3.5" />
            Withdraw
          </button>
        </div>
      </div>

      {activeTab === "roundups" ? (
        <RoundupsPanel
          goals={goals}
          selectedGoalId={selectedGoalId}
          onGoalsRefresh={refreshGoals}
        />
      ) : activeTab === "upi" ? (
        <UpiMandatesPanel
          goals={goals}
          selectedGoalId={selectedGoalId}
          onGoalsRefresh={refreshGoals}
        />
      ) : activeTab === "withdraw" ? (
        <WithdrawPanel goals={goals} onGoalsRefresh={refreshGoals} />
      ) : (
        <>
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <label className="block text-sm font-medium text-slate-700">
          Assign to Goal <span className="text-slate-400">(optional)</span>
        </label>
        <select
          value={selectedGoalId}
          onChange={(e) => setSelectedGoalId(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
        >
          <option value="">General Savings</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title} ({formatINR(g.savedAmount)} / {formatINR(g.targetAmount)})
            </option>
          ))}
        </select>

        <div className="mt-5">
          <span className="block text-sm font-medium text-slate-700">
            1-Tap Quick Amounts
          </span>
          <div className="mt-2 grid grid-cols-4 gap-2.5">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={submitting}
                onClick={() => {
                  setAmount(preset);
                  handleDeposit(preset);
                }}
                className={`rounded-xl border py-3 text-sm font-bold transition ${
                  Number(amount) === preset
                    ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/50"
                }`}
              >
                ₹{preset}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleDeposit(amount);
          }}
          className="mt-5 space-y-3 border-t border-slate-100 pt-5"
        >
          <label className="block text-sm font-medium text-slate-700">
            Or Enter Custom Amount (₹)
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={100000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Coins className="h-4 w-4" />
              {submitting ? "Saving..." : "Save Now"}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="h-5 w-5" />
            <h2 className="text-base font-bold">
              Saved {formatINR(result.transaction?.amount)}!
            </h2>
          </div>

          <div className="flex flex-wrap gap-3 text-xs font-medium text-emerald-900">
            <span className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5">
              <Flame className="h-4 w-4 text-orange-500" />
              Streak: {result.streak?.currentStreak || 1} day(s)
            </span>
            <span className="rounded-lg bg-white px-3 py-1.5">
              Total Saved: {formatINR(result.totalSaved)}
            </span>
          </div>

          {result.goal && (
            <p className="text-xs font-medium text-emerald-900">
              Goal &ldquo;{result.goal.title}&rdquo;: {result.goal.progressPercent}% complete (
              {formatINR(result.goal.savedAmount)} / {formatINR(result.goal.targetAmount)})
            </p>
          )}

          {result.newlyUnlocked?.length > 0 && (
            <div className="space-y-2 border-t border-emerald-200 pt-3">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-900">
                <Trophy className="h-4 w-4 text-amber-500" />
                Milestones Unlocked!
              </p>
              {result.newlyUnlocked.map((m) => (
                <div
                  key={m.code}
                  className="rounded-xl bg-white px-3.5 py-2.5 text-xs text-slate-800 shadow-2xs"
                >
                  <span className="font-bold text-emerald-700">{m.title}</span> —{" "}
                  {m.description}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
}

export default function SavePage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading quick save...
          </div>
        }
      >
        <QuickSaveContent />
      </Suspense>
    </AppShell>
  );
}
