"use client";

import { useCallback, useEffect, useState } from "react";
import confetti from "canvas-confetti";
import {
  ArrowUpRight,
  CheckCircle2,
  Flame,
  RefreshCw,
  Settings2,
  Sparkles,
  Trophy,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

const SPEND_PRESETS = [
  { merchant: "Chai", amount: 18 },
  { merchant: "Auto Ride", amount: 87 },
  { merchant: "Lunch", amount: 187 },
  { merchant: "Groceries", amount: 462 },
];

const ROUND_TO_OPTIONS = [10, 50, 100];
const THRESHOLD_OPTIONS = [50, 100, 200, 500];

export default function RoundupsPanel({
  goals = [],
  selectedGoalId = "",
  onGoalsRefresh,
}) {
  const [roundup, setRoundup] = useState(null);
  const [sweeps, setSweeps] = useState([]);
  const [merchant, setMerchant] = useState("");
  const [spendAmount, setSpendAmount] = useState("187");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sweepResult, setSweepResult] = useState(null);

  const loadRoundups = useCallback(async () => {
    try {
      const data = await apiFetch("/roundups");
      setRoundup(data.roundup);
      setSweeps(data.sweeps || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoundups();
  }, [loadRoundups]);

  function previewRoundup(amountVal, bucket = 10) {
    const num = Number(amountVal);
    if (!Number.isFinite(num) || num <= 0) return 0;
    const rem = Math.round((num % bucket) * 100) / 100;
    return rem === 0 ? 0 : Math.round((bucket - rem) * 100) / 100;
  }

  async function handleSimulateSpend(amountVal, merchantName) {
    const numeric = Number(amountVal);
    if (!numeric || numeric <= 0) {
      setError("Please enter a spend amount greater than ₹0");
      return;
    }

    setError("");
    setNotice("");
    setSweepResult(null);
    setBusy(true);
    try {
      const payload = {
        spendAmount: numeric,
        merchant: (merchantName || merchant || "Everyday Spend").trim(),
      };
      if (selectedGoalId) payload.goalId = selectedGoalId;

      const data = await apiFetch("/roundups/simulate", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setRoundup(data.roundup);
      if (data.autoSwept) {
        setSweepResult(data);
        confetti({
          particleCount: data.newlyUnlocked?.length ? 110 : 60,
          spread: 70,
          origin: { y: 0.65 },
        });
        await loadRoundups();
        if (onGoalsRefresh) await onGoalsRefresh();
      } else {
        setNotice(
          data.roundupAmount > 0
            ? `${formatINR(data.spendAmount)} spend → ${formatINR(
                data.roundupAmount
              )} added to pending round-ups`
            : `${formatINR(data.spendAmount)} is an exact multiple of ₹${
                data.roundup.roundTo
              } (₹0 round-up)`
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSweepNow() {
    setError("");
    setNotice("");
    setSweepResult(null);
    setBusy(true);
    try {
      const payload = {
        idempotencyKey:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`,
      };
      if (selectedGoalId) payload.goalId = selectedGoalId;

      const data = await apiFetch("/roundups/sweep", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setRoundup(data.roundup);
      setSweepResult(data);
      confetti({
        particleCount: data.newlyUnlocked?.length ? 110 : 60,
        spread: 70,
        origin: { y: 0.65 },
      });
      await loadRoundups();
      if (onGoalsRefresh) await onGoalsRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateSettings(patch) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await apiFetch("/roundups/settings", {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setRoundup(data.roundup);
      setNotice("Round-up preferences updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
        Loading round-ups...
      </div>
    );
  }

  const threshold = roundup?.sweepThreshold || 100;
  const pending = roundup?.pendingAmount || 0;
  const progressPct = Math.min(100, Math.round((pending / threshold) * 100));
  const roundTo = roundup?.roundTo || 10;
  const livePreview = previewRoundup(spendAmount, roundTo);

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-[#1B7F79]/30 bg-[#1B7F79]/10 px-4 py-3 text-sm font-medium text-[#0B3C5D]">
          {notice}
        </div>
      )}

      {/* Pending Bucket + Sweep Card */}
      <div className="rounded-2xl bg-[#0B3C5D] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-[#E3A008]">
              <Sparkles className="h-3.5 w-3.5" />
              Pending Round-Ups Bucket
            </span>
            <p className="mt-3 text-3xl font-extrabold">{formatINR(pending)}</p>
            <p className="mt-1 text-xs text-slate-200">
              {roundup?.pendingCount || 0} spare-change spend(s) queued • Auto-sweeps
              at {formatINR(threshold)}
            </p>
          </div>

          <button
            type="button"
            disabled={busy || pending < 1}
            onClick={handleSweepNow}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#E3A008] px-4 py-2.5 text-xs font-bold text-[#0B3C5D] shadow-xs transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sweep Now to Savings
          </button>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-[11px] text-slate-200">
            <span>Progress to next sweep</span>
            <span>
              {formatINR(pending)} / {formatINR(threshold)} ({progressPct}%)
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-[#1B7F79] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {sweepResult && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="h-5 w-5" />
            <h2 className="text-base font-bold">
              Swept {formatINR(sweepResult.transaction?.amount)} from Round-Ups!
            </h2>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-medium text-emerald-900">
            <span className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5">
              <Flame className="h-4 w-4 text-orange-500" />
              Streak: {sweepResult.streak?.currentStreak || 1} day(s)
            </span>
            <span className="rounded-lg bg-white px-3 py-1.5">
              Total Saved: {formatINR(sweepResult.totalSaved)}
            </span>
          </div>
          {sweepResult.goal && (
            <p className="text-xs font-medium text-emerald-900">
              Goal &ldquo;{sweepResult.goal.title}&rdquo;:{" "}
              {sweepResult.goal.progressPercent}% complete
            </p>
          )}
          {sweepResult.newlyUnlocked?.length > 0 && (
            <div className="space-y-1.5 border-t border-emerald-200 pt-2.5">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-900">
                <Trophy className="h-4 w-4 text-amber-500" />
                Milestones Unlocked!
              </p>
              {sweepResult.newlyUnlocked.map((m) => (
                <div
                  key={m.code}
                  className="rounded-xl bg-white px-3 py-2 text-xs text-slate-800"
                >
                  <span className="font-bold text-emerald-700">{m.title}</span> —{" "}
                  {m.description}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Spend Simulator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0B3C5D]">
              Simulate Everyday Spend
            </h2>
            <p className="text-xs text-[#5F6C7B]">
              Rounding up to nearest <strong>₹{roundTo}</strong> (e.g. ₹187 →{" "}
              ₹{previewRoundup(187, roundTo)} saved)
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              roundup?.enabled
                ? "bg-[#1B7F79]/10 text-[#1B7F79]"
                : "bg-slate-100 text-[#5F6C7B]"
            }`}
          >
            {roundup?.enabled ? "Active" : "Paused"}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {SPEND_PRESETS.map((preset) => {
            const ru = previewRoundup(preset.amount, roundTo);
            return (
              <button
                key={preset.merchant}
                type="button"
                disabled={busy || !roundup?.enabled}
                onClick={() => handleSimulateSpend(preset.amount, preset.merchant)}
                className="rounded-xl border border-slate-200 bg-[#EEF4F8]/50 p-3 text-left transition hover:border-[#1B7F79] hover:bg-[#1B7F79]/5 disabled:opacity-50"
              >
                <p className="text-xs font-semibold text-[#0B3C5D]">
                  {preset.merchant}
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-[#1F2933]">
                  ₹{preset.amount}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#1B7F79]">
                  +₹{ru} round-up
                </p>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSimulateSpend(spendAmount, merchant);
          }}
          className="mt-5 grid gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-12"
        >
          <input
            type="text"
            placeholder="Merchant (e.g. Swiggy)"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none sm:col-span-5"
          />
          <input
            type="number"
            min={1}
            max={100000}
            step="0.01"
            placeholder="Spend ₹"
            value={spendAmount}
            onChange={(e) => setSpendAmount(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-[#1B7F79] focus:outline-none sm:col-span-4"
          />
          <button
            type="submit"
            disabled={busy || !roundup?.enabled}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#1B7F79] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50 sm:col-span-3"
          >
            <span>+₹{livePreview}</span>
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* Rules & Settings */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#0B3C5D]">
            <Settings2 className="h-4 w-4 text-[#1B7F79]" />
            <h2 className="text-base font-bold">Round-Up Rules</h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleUpdateSettings({ enabled: !roundup?.enabled })}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              roundup?.enabled
                ? "bg-[#1B7F79] text-white"
                : "bg-slate-200 text-slate-700"
            }`}
          >
            {roundup?.enabled ? "Enabled" : "Paused"}
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#5F6C7B]">
              Round up to nearest
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {ROUND_TO_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={busy}
                  onClick={() => handleUpdateSettings({ roundTo: opt })}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    roundTo === opt
                      ? "border-[#1B7F79] bg-[#1B7F79]/10 text-[#1B7F79]"
                      : "border-slate-200 text-[#0B3C5D] hover:bg-slate-50"
                  }`}
                >
                  ₹{opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5F6C7B]">
              Auto-sweep threshold
            </label>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {THRESHOLD_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={busy}
                  onClick={() => handleUpdateSettings({ sweepThreshold: opt })}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    threshold === opt
                      ? "border-[#1B7F79] bg-[#1B7F79]/10 text-[#1B7F79]"
                      : "border-slate-200 text-[#0B3C5D] hover:bg-slate-50"
                  }`}
                >
                  ₹{opt}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#5F6C7B]">
              Default Goal for Sweeps
            </label>
            <select
              disabled={busy}
              value={roundup?.defaultGoalId || ""}
              onChange={(e) =>
                handleUpdateSettings({
                  defaultGoalId: e.target.value || null,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B3C5D] focus:border-[#1B7F79] focus:outline-none"
            >
              <option value="">General Savings</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-[#EEF4F8]/50 px-3.5 py-2.5 text-xs font-semibold text-[#0B3C5D]">
              <span>Auto-sweep when threshold met</span>
              <input
                type="checkbox"
                checked={Boolean(roundup?.autoSweep)}
                disabled={busy}
                onChange={(e) =>
                  handleUpdateSettings({ autoSweep: e.target.checked })
                }
                className="h-4 w-4 accent-[#1B7F79]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Recent Spends & Sweep History */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#0B3C5D]">Recent Spends</h3>
          {!roundup?.recentSpends?.length ? (
            <p className="mt-3 text-xs text-[#5F6C7B]">
              No simulated spends yet. Try tapping Chai (₹18) above!
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {roundup.recentSpends.slice(0, 6).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between rounded-xl bg-[#EEF4F8]/60 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#0B3C5D]">
                      {item.merchant}
                    </p>
                    <p className="text-[11px] text-[#5F6C7B]">
                      Spent {formatINR(item.spendAmount)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#1B7F79]">
                      +{formatINR(item.roundupAmount)}
                    </p>
                    <span className="text-[10px] font-medium text-[#5F6C7B]">
                      {item.swept ? "Swept" : "Pending"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#0B3C5D]">Sweep History</h3>
          {sweeps.length === 0 ? (
            <p className="mt-3 text-xs text-[#5F6C7B]">
              No sweeps yet. Accumulate ₹1+ and hit Sweep Now!
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {sweeps.slice(0, 6).map((sw) => (
                <li
                  key={sw.id}
                  className="flex items-center justify-between rounded-xl bg-[#EEF4F8]/60 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#0B3C5D]">
                      {sw.goalTitle || "General Savings"}
                    </p>
                    <p className="text-[11px] text-[#5F6C7B]">
                      {sw.spendCount} spend(s) • {formatShortDate(sw.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#1B7F79]">
                      {formatINR(sw.amount)}
                    </p>
                    <span className="text-[10px] font-medium uppercase text-[#5F6C7B]">
                      {sw.trigger.replace("_", " ")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
