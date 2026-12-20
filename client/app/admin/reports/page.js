"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  BarChart3,
  Download,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch, getAdminSession } from "@/lib/adminApi";
import { formatINR } from "@/lib/format";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
const DAY_RANGES = [7, 14, 30, 90];

export default function AdminReportsPage() {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async (selectedDays) => {
    setLoading(true);
    setError("");
    try {
      const data = await adminFetch(`/reports/analytics?days=${selectedDays}`);
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(days);
  }, [days, loadReport]);

  async function handleExportCsv() {
    try {
      const { token } = getAdminSession();
      const res = await fetch(
        `${API_BASE}/admin/reports/acquisition/export?days=${days}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      if (!res.ok) throw new Error("Failed to export acquisition CSV");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `microsave-daily-acquisition-${days}d.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  const summary = report?.summary || {};
  const chartData = (report?.dailySeries || []).map((row) => ({
    ...row,
    shortDate: row.date.slice(5),
  }));

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Analytics &amp; Daily Acquisition Reports
            </h1>
            <p className="text-sm text-slate-600">
              Daily user signups, active savers, conversion funnel, and event breakdown (IST).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              {DAY_RANGES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    days === d
                      ? "bg-emerald-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading analytics report...
          </div>
        ) : (
          <>
            {/* Period KPIs */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                  <span>Signups ({days}D)</span>
                  <UserPlus className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">
                  {summary.periodSignups ?? 0}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Avg {summary.avgDailySignups ?? 0}/day • Peak{" "}
                  {summary.peakDay?.signups || 0} ({summary.peakDay?.date || "—"})
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                  <span>Signup → First Save</span>
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-emerald-700">
                  {summary.signupToSaveRate ?? 0}%
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Goal creation rate: {summary.signupToGoalRate ?? 0}%
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                  <span>Deposits ({days}D)</span>
                  <Wallet className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">
                  {formatINR(summary.periodDepositVolume ?? 0)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Total registered users: {summary.totalUsers ?? 0}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                  <span>Platform Mix</span>
                  <Users className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(report?.platformBreakdown || []).length === 0 ? (
                    <span className="text-sm text-slate-400">No events yet</span>
                  ) : (
                    report.platformBreakdown.map((p) => (
                      <span
                        key={p.platform}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800"
                      >
                        {p.platform}: {p.count}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </section>

            {/* Charts */}
            <section className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Daily User Acquisition &amp; Active Savers
                  </h2>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="signups" name="New Signups" fill="#0B3C5D" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="activeSavers" name="Active Savers" fill="#1B7F79" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="mb-3 text-base font-bold text-slate-900">
                  Daily Deposit vs Withdrawal Volume (₹)
                </h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip formatter={(v) => formatINR(v)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="depositVolume" name="Deposits" fill="#1B7F79" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="withdrawVolume" name="Withdrawals" fill="#E3A008" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>

            {/* Conversion Funnel & Events */}
            <section className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-bold text-slate-900">
                  Customer Conversion Funnel
                </h2>
                <div className="mt-4 space-y-3">
                  {(report?.conversionFunnel || []).map((step) => (
                    <div key={step.stage} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold text-slate-700">
                        <span>{step.stage}</span>
                        <span>
                          {step.count} ({step.percent}%)
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{ width: `${Math.min(100, step.percent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-bold text-slate-900">
                  Tracked Events ({days}D)
                </h2>
                {!report?.eventCounts?.length ? (
                  <p className="mt-3 text-xs text-slate-500">
                    No analytics events recorded in this period.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {report.eventCounts.map((ev) => (
                      <div
                        key={ev.eventName}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-xs"
                      >
                        <span className="font-mono font-semibold text-slate-800">
                          {ev.eventName}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 font-bold text-emerald-700">
                          {ev.count}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Daily Table (Latest First) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                Daily Acquisition Breakdown
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 uppercase text-slate-500">
                      <th className="py-2 pr-4">Date (IST)</th>
                      <th className="py-2 pr-4">New Signups</th>
                      <th className="py-2 pr-4">Active Savers</th>
                      <th className="py-2 pr-4">Deposits (#)</th>
                      <th className="py-2 pr-4">Deposit Vol</th>
                      <th className="py-2">Withdraw Vol</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...(report?.dailySeries || [])]
                      .reverse()
                      .slice(0, 14)
                      .map((row) => (
                        <tr key={row.date}>
                          <td className="py-2 pr-4 font-mono font-semibold text-slate-800">
                            {row.date}
                          </td>
                          <td className="py-2 pr-4 font-bold text-slate-900">
                            {row.signups}
                          </td>
                          <td className="py-2 pr-4 text-emerald-700">
                            {row.activeSavers}
                          </td>
                          <td className="py-2 pr-4 text-slate-600">
                            {row.depositCount}
                          </td>
                          <td className="py-2 pr-4 font-medium text-emerald-700">
                            {formatINR(row.depositVolume)}
                          </td>
                          <td className="py-2 text-slate-600">
                            {formatINR(row.withdrawVolume)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
