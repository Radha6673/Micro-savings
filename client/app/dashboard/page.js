"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Flame,
  Plus,
  Trophy,
  Sparkles,
  ArrowRight,
  Download,
  Snowflake,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import ProgressRing from "@/components/ProgressRing";
import SavingsChart from "@/components/SavingsChart";
import { apiFetch, getTokens } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";
import { useLanguage } from "@/lib/i18n";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export default function DashboardPage() {
  const { t } = useLanguage();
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

  async function handleDownloadStatement() {
    try {
      const { accessToken } = getTokens();
      const res = await fetch(`${API_BASE}/savings/statement`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (!res.ok) throw new Error("Could not download statement");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "microsave-statement.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  const activeGoals = (dashboard?.goals || []).filter((g) => g.status === "active");
  const topNudgeGoal = activeGoals.find((g) => g.nudge);

  return (
    <AppShell>
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
          Loading your savings dashboard...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#B42318]">
          {error}
        </div>
      ) : (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-[#0B3C5D] p-5 text-white shadow-sm sm:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-200">
                    {t.totalSaved}
                  </p>
                  <p className="mt-1 text-3xl font-extrabold">
                    {formatINR(dashboard.totalSaved)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-200">
                    <span>
                      {t.savedToday}: {formatINR(dashboard.todaySaved)}
                    </span>
                    {dashboard.level && (
                      <span className="rounded-full bg-[#1B7F79] px-2.5 py-0.5 font-semibold text-white">
                        {t.level} {dashboard.level.level}: {dashboard.level.name}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/portfolio"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15"
                  >
                    Gold &amp; Holdings
                  </Link>
                  <Link
                    href="/save"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#E3A008] px-4 py-2 text-xs font-bold text-[#0B3C5D] shadow-xs hover:opacity-95"
                  >
                    <Plus className="h-4 w-4" />
                    {t.quickSave}
                  </Link>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#5F6C7B]">
                  {t.dailyStreak}
                </span>
                <Flame className="h-5 w-5 text-[#E3A008]" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-[#0B3C5D]">
                  {dashboard.streak.currentStreak}
                </span>
                <span className="text-sm font-medium text-[#5F6C7B]">
                  {t.days}
                </span>
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#EEF4F8] px-2 py-0.5 text-[11px] font-semibold text-[#0B3C5D]">
                  <Snowflake className="h-3 w-3 text-[#1B7F79]" />
                  {dashboard.streak.freezeCount || 0} {t.freezes}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-[#5F6C7B]">
                <span>
                  {t.best}: {dashboard.streak.longestStreak}d
                </span>
                <Link
                  href="/rewards"
                  className="inline-flex items-center gap-1 font-semibold text-[#1B7F79] hover:underline"
                >
                  <Trophy className="h-3.5 w-3.5 text-[#E3A008]" />
                  {dashboard.unlockedMilestonesCount} badges
                </Link>
              </div>
            </div>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1B7F79]/25 bg-white px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1B7F79] text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#0B3C5D]">
                  {topNudgeGoal
                    ? `${topNudgeGoal.title}: ${topNudgeGoal.nudge}`
                    : dashboard.todaySaved > 0
                    ? t.nudgeKeepAlive
                    : t.nudgeStartToday}
                </p>
                <p className="text-xs text-[#5F6C7B]">
                  {t.brandTagline}
                </p>
              </div>
            </div>
            <Link
              href={topNudgeGoal ? `/save?goalId=${topNudgeGoal.id}` : "/save"}
              className="inline-flex items-center gap-1 rounded-full bg-[#1B7F79] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
            >
              {t.saveNowCta}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0B3C5D]">
                {t.yourGoals}
              </h2>
              <Link
                href="/goals"
                className="text-xs font-semibold text-[#1B7F79] hover:underline"
              >
                {t.manageGoals}
              </Link>
            </div>

            {dashboard.goals.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center">
                <p className="text-sm text-[#5F6C7B]">
                  No savings goals yet. Create a goal like &ldquo;Bike — ₹30,000&rdquo;.
                </p>
                <Link
                  href="/goals"
                  className="mt-3 inline-block rounded-full bg-[#1B7F79] px-5 py-2 text-xs font-semibold text-white hover:opacity-95"
                >
                  Create Your First Goal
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
                        <h3 className="truncate text-sm font-semibold text-[#0B3C5D]">
                          {goal.title}
                        </h3>
                        <span className="rounded-full bg-[#EEF4F8] px-2 py-0.5 text-[11px] font-medium capitalize text-[#5F6C7B]">
                          {goal.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#5F6C7B]">
                        {formatINR(goal.savedAmount)} of {formatINR(goal.targetAmount)}
                      </p>
                      {goal.nudge && (
                        <p className="mt-1 text-[11px] font-semibold text-[#1B7F79]">
                          {goal.nudge}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="grid gap-4 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-3">
              <h2 className="mb-3 text-base font-bold text-[#0B3C5D]">
                {t.recentSavings}
              </h2>
              <SavingsChart transactions={history} />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <Link
                  href="/activity"
                  className="text-base font-bold text-[#0B3C5D] hover:text-[#1B7F79] hover:underline"
                >
                  {t.recentActivity}
                </Link>
                <button
                  type="button"
                  onClick={handleDownloadStatement}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0B3C5D] hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5 text-[#1B7F79]" />
                  {t.downloadStatement}
                </button>
              </div>
              {dashboard.recentTransactions.length === 0 ? (
                <p className="text-sm text-[#5F6C7B]">No deposits recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {dashboard.recentTransactions.map((tx) => (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#1F2933]">
                          {tx.goalTitle || "General Savings"}
                        </p>
                        <p className="text-xs text-[#5F6C7B]">
                          {formatShortDate(tx.createdAt)}
                        </p>
                      </div>
                      <span className="font-semibold text-[#1B7F79]">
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
