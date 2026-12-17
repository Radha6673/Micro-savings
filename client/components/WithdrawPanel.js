"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

const REASONS = ["Emergency", "Goal achieved", "Personal expense", "Other"];

export default function WithdrawPanel({ goals = [], onGoalsRefresh }) {
  const [totalSaved, setTotalSaved] = useState(0);
  const [allGoals, setAllGoals] = useState([]);
  const [recentWithdrawals, setRecentWithdrawals] = useState([]);
  const [goalId, setGoalId] = useState("");
  const [amount, setAmount] = useState("100");
  const [reason, setReason] = useState("Personal expense");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [dashData, histData] = await Promise.all([
        apiFetch("/dashboard"),
        apiFetch("/savings/history?type=withdraw&limit=6"),
      ]);
      setTotalSaved(dashData.totalSaved || 0);
      setAllGoals(dashData.goals || []);
      setRecentWithdrawals(histData.transactions || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const goalsList = allGoals.length ? allGoals : goals;
  const allocatedToGoals = goalsList.reduce(
    (sum, g) => sum + (g.savedAmount || 0),
    0
  );
  const generalBalance = Math.max(0, totalSaved - allocatedToGoals);
  const selectedGoal = goalsList.find((g) => g.id === goalId);
  const availableFromSource = selectedGoal
    ? selectedGoal.savedAmount || 0
    : generalBalance;

  async function handleWithdraw(e) {
    e.preventDefault();
    const numeric = Number(amount);
    if (!numeric || numeric < 1) {
      setError("Please enter an amount of at least ₹1.");
      return;
    }

    setError("");
    setResult(null);
    setSubmitting(true);
    try {
      const payload = {
        amount: numeric,
        reason,
        idempotencyKey:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`,
      };
      if (goalId) payload.goalId = goalId;

      const data = await apiFetch("/savings/withdraw", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setResult(data);
      await loadData();
      if (onGoalsRefresh) await onGoalsRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
        Loading withdrawable balances...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Available Balance Banner */}
      <div className="rounded-2xl bg-[#0B3C5D] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Total Available Balance
            </p>
            <p className="mt-1 text-3xl font-extrabold">{formatINR(totalSaved)}</p>
            <p className="mt-1 text-xs text-slate-200">
              Unallocated General Savings: {formatINR(generalBalance)} • In Goals:{" "}
              {formatINR(allocatedToGoals)}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#E3A008]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero penalties or lock-ins
          </span>
        </div>
      </div>

      {/* Withdraw Form */}
      <form
        onSubmit={handleWithdraw}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div>
          <label className="block text-sm font-medium text-[#0B3C5D]">
            Withdraw From
          </label>
          <select
            value={goalId}
            onChange={(e) => setGoalId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#1F2933] focus:border-[#1B7F79] focus:outline-none"
          >
            <option value="">
              General Savings ({formatINR(generalBalance)} available)
            </option>
            {goalsList
              .filter((g) => (g.savedAmount || 0) > 0)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({formatINR(g.savedAmount)} available)
                </option>
              ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-[#0B3C5D]">
                Amount (₹)
              </label>
              {availableFromSource >= 1 && (
                <button
                  type="button"
                  onClick={() => setAmount(String(availableFromSource))}
                  className="text-xs font-semibold text-[#1B7F79] hover:underline"
                >
                  Max ({formatINR(availableFromSource)})
                </button>
              )}
            </div>
            <input
              type="number"
              min={1}
              max={100000}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-[#1B7F79] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0B3C5D]">
              Reason <span className="text-slate-400">(optional)</span>
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#1F2933] focus:border-[#1B7F79] focus:outline-none"
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || availableFromSource < 1}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B3C5D] py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ArrowDownLeft className="h-4 w-4" />
          {submitting ? "Processing..." : "Withdraw (Simulated MVP)"}
        </button>
      </form>

      {result && (
        <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <div className="flex items-center gap-2 font-bold text-emerald-800">
            <CheckCircle2 className="h-5 w-5" />
            <span>
              Withdrew {formatINR(result.transaction?.amount)} successfully!
            </span>
          </div>
          <p className="text-xs">
            Remaining total saved: <strong>{formatINR(result.totalSaved)}</strong>
          </p>
        </div>
      )}

      {/* Recent Withdrawals */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-sm font-bold text-[#0B3C5D]">Recent Withdrawals</h3>
        {recentWithdrawals.length === 0 ? (
          <p className="mt-2.5 text-xs text-[#5F6C7B]">
            No withdrawals yet. Your savings stay available whenever you need them.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {recentWithdrawals.map((tx) => (
              <li
                key={tx.id}
                className="flex items-center justify-between rounded-xl bg-[#EEF4F8]/60 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#0B3C5D]">
                    {tx.goalTitle || "General Savings"}
                  </p>
                  <p className="text-[11px] text-[#5F6C7B]">
                    {formatShortDate(tx.createdAt)}
                  </p>
                </div>
                <span className="font-bold text-[#0B3C5D]">
                  -{formatINR(tx.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
