"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Flame, Plus, Trophy, Sparkles, ArrowRight } from "lucide-react";
import AppShell from "@/components/AppShell";
import ProgressRing from "@/components/ProgressRing";
import SavingsChart from "@/components/SavingsChart";
import { apiFetch } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [dashData, historyData] = await Promise.all([
          apiFetch("/dashboard"),
          apiFetch("/savings/history?limit=30"),
        ]);
        if (!active) return;
        setDashboard(dashData);
        setHistory(historyData.transactions || []);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const activeGoals = (dashboard?.goals || []).filter((g) => g.status === "active");
  const topNudgeGoal = activeGoals.find((g) => g.nudge);

  return (
    <AppShell>
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading your savings dashboard...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Stats */}
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-emerald-600 p-5 text-white shadow-sm sm:col-span-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-emerald-100">
                    Total Saved (Simulated MVP)
                  </p>
                  <p className="mt-1 text-3xl font-extrabold">
                    {formatINR(dashboard.totalSaved)}
                  </p>
                  <p className="mt-2 text-xs text-emerald-100">
                    Saved today: {formatINR(dashboard.todaySaved)}
                  </p>
                </div>
                <Link
                  href="/save"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 shadow-xs hover:bg-emerald-50"
                >
                  <Plus className="h-4 w-4" />
                  Quick Save
                </Link>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Daily Streak
                </span>
                <Flame className="h-5 w-5 text-orange-500" />
              </div>
              <div className="mt-2">
                <span className="text-3xl font-extrabold text-slate-900">
                  {dashboard.streak.currentStreak}
                </span>
                <span className="ml-1.5 text-sm font-medium text-slate-500">
                  days
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>Best: {dashboard.streak.longestStreak}d</span>
                <Link
                  href="/rewards"
                  className="inline-flex items-center gap-1 font-medium text-emerald-600 hover:underline"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  {dashboard.unlockedMilestonesCount} badges
                </Link>
              </div>
            </div>
          </section>

          {/* Behavioural Nudge */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-950">
                  {topNudgeGoal
                    ? `${topNudgeGoal.title}: ${topNudgeGoal.nudge}`
                    : dashboard.todaySaved > 0
                    ? "Awesome! You kept your saving habit alive today."
                    : "Save just ₹10 today to grow your streak!"}
                </p>
                <p className="text-xs text-emerald-800">
                  Small daily actions compound faster than you think.
                </p>
              </div>
            </div>
            <Link
              href={topNudgeGoal ? `/save?goalId=${topNudgeGoal.id}` : "/save"}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Save ₹10 Now
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          {/* Active Goals */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Your Goals</h2>
              <Link
                href="/goals"
                className="text-xs font-semibold text-emerald-600 hover:underline"
              >
                Manage Goals
              </Link>
            </div>

            {dashboard.goals.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center">
                <p className="text-sm text-slate-600">
                  No savings goals yet. Create a goal like &ldquo;Bike — ₹30,000&rdquo;.
                </p>
                <Link
                  href="/goals"
                  className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Create First Goal
                </Link>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {dashboard.goals.slice(0, 4).map((goal) => (
                  <div
                    key={goal.id}
                    className="flex items-center gap-4 rounded-xl border border-slate-200 p-4"
                  >
                    <ProgressRing percent={goal.progressPercent} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-sm font-semibold text-slate-900">
                          {goal.title}
                        </h3>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-600">
                          {goal.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {formatINR(goal.savedAmount)} of {formatINR(goal.targetAmount)}
                      </p>
                      {goal.nudge && (
                        <p className="mt-1 text-[11px] font-medium text-emerald-700">
                          {goal.nudge}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Chart & Recent Transactions */}
          <section className="grid gap-4 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-3">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                Recent Daily Savings
              </h2>
              <SavingsChart transactions={history} />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                Recent Activity
              </h2>
              {dashboard.recentTransactions.length === 0 ? (
                <p className="text-sm text-slate-500">No deposits recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {dashboard.recentTransactions.map((tx) => (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-800">
                          {tx.goalTitle || "General Savings"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatShortDate(tx.createdAt)}
                        </p>
                      </div>
                      <span className="font-semibold text-emerald-700">
                        +{formatINR(tx.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
