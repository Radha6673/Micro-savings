"use client";

import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch, getAdminSession } from "@/lib/adminApi";
import { formatShortDate } from "@/lib/format";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [adminEmail, setAdminEmail] = useState("");
  const [targetType, setTargetType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (adminEmail.trim()) params.set("adminEmail", adminEmail.trim());
      if (targetType) params.set("targetType", targetType);
      const data = await adminFetch(`/audit-logs?${params.toString()}`);
      setLogs(data.logs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [adminEmail, targetType]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Audit Log</h1>
            <p className="text-sm text-slate-600">
              Immutable record of every admin action (who, what, target, when).
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              try {
                const { token } = getAdminSession();
                const res = await fetch(`${API_BASE}/admin/audit-logs/export`, {
                  headers: token ? { Authorization: `Bearer ${token}` } : {},
                });
                if (!res.ok) throw new Error("Export restricted to Compliance / Super Admin");
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "microsave-audit-logs.csv";
                a.click();
                URL.revokeObjectURL(url);
              } catch (err) {
                setError(err.message);
              }
            }}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Export CSV
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadLogs();
          }}
          className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4"
        >
          <input
            type="text"
            placeholder="Filter by admin email..."
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            className="min-w-56 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={targetType}
            onChange={(e) => setTargetType(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Targets</option>
            <option value="auth">Auth</option>
            <option value="user">User</option>
            <option value="milestone">Milestone</option>
            <option value="notification">Notification</option>
            <option value="content">Content</option>
            <option value="config">Config</option>
            <option value="admin">Admin</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Filter
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Loading audit trail...
            </p>
          ) : logs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No audit log entries found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="py-2 pr-4">When</th>
                    <th className="py-2 pr-4">Admin</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Target</th>
                    <th className="py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-slate-500">
                        {formatShortDate(l.createdAt)}
                      </td>
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-slate-900">
                          {l.adminEmail}
                        </p>
                        <p className="text-[11px] uppercase text-slate-500">
                          {l.adminRole}
                        </p>
                      </td>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-emerald-700">
                        {l.action}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-700">
                        {l.targetType} {l.targetId ? `(${l.targetId})` : ""}
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-slate-500">
                        {JSON.stringify(l.details)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
