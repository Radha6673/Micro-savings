"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus, Pause, Play, Coins } from "lucide-react";
import AppShell from "@/components/AppShell";
import ProgressRing from "@/components/ProgressRing";
import { apiFetch } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

export default function GoalsPage() {
  const [goals, setGoals] = useState([]);
  const [filter, setFilter] = useState("all");
  const [title, setTitle] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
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

  async function handleCreateGoal(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        targetAmount: Number(targetAmount),
      };
      if (deadline) payload.deadline = deadline;

      await apiFetch("/goals", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setTitle("");
      setTargetAmount("");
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Savings Goals</h1>
            <p className="text-sm text-slate-600">
              Give your savings a name and track goal-gradient progress.
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Create Goal Form */}
        <form
          onSubmit={handleCreateGoal}
          className="rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-slate-900">
            Create New Commitment Goal
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Goal title (e.g. Bike Fund)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
            <input
              type="number"
              required
              min={1}
              placeholder="Target amount (₹)"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-600 focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {submitting ? "Creating..." : "Add Goal"}
          </button>
        </form>

        {/* Filter Tabs */}
        <div className="flex gap-2">
          {["all", "active", "completed", "paused"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                filter === tab
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Goals List */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading goals...
          </div>
        ) : visibleGoals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No goals found in this view.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {visibleGoals.map((goal) => (
              <div
                key={goal.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start gap-4">
                  <ProgressRing percent={goal.progressPercent} size={72} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-base font-bold text-slate-900">
                        {goal.title}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          goal.status === "completed"
                            ? "bg-emerald-100 text-emerald-800"
                            : goal.status === "paused"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {goal.status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-700">
                      {formatINR(goal.savedAmount)} / {formatINR(goal.targetAmount)}
                    </p>
                    {goal.deadline && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Target date: {formatShortDate(goal.deadline)}
                      </p>
                    )}
                    {goal.nudge && (
                      <p className="mt-1.5 text-xs font-semibold text-emerald-700">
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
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
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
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
