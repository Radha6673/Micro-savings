"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Users, UserPlus, Wallet, Flame, AlertTriangle, Target, BarChart3, Activity } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";
import { formatINR } from "@/lib/format";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      adminFetch("/dashboard"),
      fetch(`${API_BASE}/health/details`)
        .then((r) => r.json())
        .catch(() => null),
    ])
      .then(([dashData, healthData]) => {
        setData(dashData);
        setHealth(healthData);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const kpis = data?.kpis || {};
  const cards = [
    { label: "Total Users", value: kpis.totalUsers ?? 0, icon: Users },
    { label: "Today's Sign-ups", value: kpis.todaySignups ?? 0, icon: UserPlus },
    { label: "Active Users (7d Savers)", value: `${kpis.activeUsers ?? 0} (${kpis.activeSavers7d ?? 0})`, icon: Users },
    { label: "Total Saved", value: formatINR(kpis.totalSaved ?? 0), icon: Wallet },
    { label: "Active Streaks", value: kpis.activeStreaks ?? 0, icon: Flame },
    { label: "Failed Transactions", value: kpis.failedTransactions ?? 0, icon: AlertTriangle },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
            <p className="text-sm text-slate-600">
              Real-time overview of MicroSave users, savings, streaks, and goals.
            </p>
          </div>
          <Link
            href="/admin/reports"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <BarChart3 className="h-4 w-4" />
            Daily Acquisition &amp; Analytics Reports
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading dashboard metrics...
          </div>
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {label}
                    </span>
                    <Icon className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold text-slate-900">
                    {value}
                  </p>
                </div>
              ))}
            </section>

            {health && (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Activity className="h-4 w-4 text-emerald-600" />
                  <span>System Health &amp; Monitoring</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-slate-600">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold uppercase ${
                      health.status === "ok"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    API: {health.status}
                  </span>
                  <span>DB: {health.database}</span>
                  <span>Uptime: {Math.floor((health.uptimeSeconds || 0) / 60)}m</span>
                  <span>RAM: {health.memoryMb} MB</span>
                  <span>5xx Errors: {health.stats?.errors5xx ?? 0}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-semibold ${
                      health.sentryEnabled
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    Sentry: {health.sentryEnabled ? "Active" : "Not configured"}
                  </span>
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center gap-2">
                <Target className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">Top Goals</h2>
              </div>
              {data?.topGoals?.length === 0 ? (
                <p className="text-sm text-slate-500">No goals created yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-2 pr-4">Goal</th>
                        <th className="py-2 pr-4">User</th>
                        <th className="py-2 pr-4">Saved</th>
                        <th className="py-2 pr-4">Target</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.topGoals.map((g) => (
                        <tr key={g.id}>
                          <td className="py-2.5 pr-4 font-semibold text-slate-900">
                            {g.title}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600">{g.userName}</td>
                          <td className="py-2.5 pr-4 font-medium text-emerald-700">
                            {formatINR(g.savedAmount)}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600">
                            {formatINR(g.targetAmount)}
                          </td>
                          <td className="py-2.5">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                              {g.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
