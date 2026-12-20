"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus, Pause, Play, Coins } from "lucide-react";
import AppShell from "@/components/AppShell";
import ProgressRing from "@/components/ProgressRing";
import { apiFetch } from "@/lib/api";
import { trackGaEvent } from "@/lib/gtag";
import { formatINR, formatShortDate } from "@/lib/format";

const GOAL_TEMPLATES = [
  { key: "phone", label: "New Phone", amount: 15000 },
  { key: "bike", label: "Bike or Scooter", amount: 30000 },
  { key: "emergency", label: "Emergency Fund", amount: 5000 },
  { key: "trip", label: "Trip", amount: 8000 },
];

export default function GoalsPage() {
  const [goals, setGoals] = useState([]);
  const [filter, setFilter] = useState("all");
  const [title, setTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [template, setTemplate] = useState("custom");
  const [deadline, setDeadline] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function loadGoals() {
    try {
      const data = await apiFetch("/goals");
      setGoals(data.goals || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGoals();
  }, []);

  function applyTemplate(tpl) {
    setTemplate(tpl.key);
    setTitle(tpl.label);
    setTargetAmount(String(tpl.amount));
  }

  async function handleCreateGoal(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        targetAmount: Number(targetAmount),
        template,
      };
      if (deadline) payload.deadline = deadline;

      await apiFetch("/goals", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      trackGaEvent("create_goal", {
        template,
        target_amount: Number(targetAmount),
      });

      setTitle("");
      setTargetAmount("");
      setTemplate("custom");
      setDeadline("");
      await loadGoals();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function togglePause(goal) {
    const nextStatus = goal.status === "paused" ? "active" : "paused";
    try {
      await apiFetch(`/goals/${goal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadGoals();
    } catch (err) {
      setError(err.message);
    }
  }

  const visibleGoals =
    filter === "all" ? goals : goals.filter((g) => g.status === filter);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0B3C5D]">Savings Goals</h1>
          <p className="text-sm text-[#5F6C7B]">
            Run up to 5 active goals (₹100 to ₹10,00,000) and track progress without penalty.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B42318]">
            {error}
          </div>
        )}

        <form
          onSubmit={handleCreateGoal}
          className="rounded-xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-[#0B3C5D]">
            Create New Commitment Goal
          </h2>

          <div className="mt-3 flex flex-wrap gap-2">
            {GOAL_TEMPLATES.map((tpl) => (
              <button
                key={tpl.key}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  template === tpl.key
                    ? "border-[#1B7F79] bg-[#1B7F79]/10 text-[#1B7F79]"
                    : "border-slate-200 bg-[#EEF4F8] text-[#0B3C5D] hover:border-[#1B7F79]"
                }`}
              >
                {tpl.label} • {formatINR(tpl.amount)}
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              minLength={2}
              maxLength={40}
              placeholder="Goal title (e.g. Bike Fund)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
            />
            <input
              type="number"
              required
              min={100}
              max={1000000}
              placeholder="Target ₹100 - ₹10,00,000"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
            />
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#5F6C7B] focus:border-[#1B7F79] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {submitting ? "Creating..." : "Add Goal"}
          </button>
        </form>

        <div className="flex gap-2">
          {["all", "active", "completed", "paused"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                filter === tab
                  ? "bg-[#0B3C5D] text-white"
                  : "border border-slate-200 bg-white text-[#5F6C7B] hover:bg-slate-100"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
            Loading goals...
          </div>
        ) : visibleGoals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
            No goals found in this view.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {visibleGoals.map((goal) => (
              <div
                key={goal.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start gap-4">
                  <ProgressRing percent={goal.progressPercent} size={72} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/goals/${goal.id}`}
                        className="truncate text-base font-bold text-[#0B3C5D] hover:text-[#1B7F79] hover:underline"
                      >
                        {goal.title}
                      </Link>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          goal.status === "completed"
                            ? "bg-teal-100 text-[#1B7F79]"
                            : goal.status === "paused"
                            ? "bg-amber-100 text-[#B45309]"
                            : "bg-[#EEF4F8] text-[#0B3C5D]"
                        }`}
                      >
                        {goal.status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[#1F2933]">
                      {formatINR(goal.savedAmount)} / {formatINR(goal.targetAmount)}
                    </p>
                    {goal.deadline && (
                      <p className="mt-0.5 text-xs text-[#5F6C7B]">
                        Target date: {formatShortDate(goal.deadline)}
                      </p>
                    )}
                    {goal.projectedDate && (
                      <p className="mt-0.5 text-xs text-[#1B7F79]">
                        Projected finish: {formatShortDate(goal.projectedDate)}
                      </p>
                    )}
                    {goal.nudge && (
                      <p className="mt-1.5 text-xs font-semibold text-[#1B7F79]">
                        {goal.nudge}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  {goal.status !== "completed" && (
                    <button
                      type="button"
                      onClick={() => togglePause(goal)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#5F6C7B] hover:bg-slate-100"
                    >
                      {goal.status === "paused" ? (
                        <>
                          <Play className="h-3.5 w-3.5" /> Resume
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" /> Pause
                        </>
                      )}
                    </button>
                  )}
                  {goal.status === "active" && (
                    <Link
                      href={`/save?goalId=${goal.id}`}
                      className="inline-flex items-center gap-1 rounded-full bg-[#E3A008] px-3.5 py-1.5 text-xs font-bold text-[#0B3C5D] hover:opacity-95"
                    >
                      <Coins className="h-3.5 w-3.5" />
                      Save to Goal
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
