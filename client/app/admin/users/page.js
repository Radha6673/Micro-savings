"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, Ban, CheckCircle2, Clock } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";
import { formatINR, formatShortDate } from "@/lib/format";

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (statusFilter) params.set("status", statusFilter);
      const data = await adminFetch(`/users?${params.toString()}`);
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function inspectUser(userId) {
    setError("");
    try {
      const detail = await adminFetch(`/users/${userId}`);
      setSelectedDetail(detail);
      setSuspendReason("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStatusChange(userId, nextStatus) {
    setError("");
    try {
      await adminFetch(`/users/${userId}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          reason: nextStatus === "suspended" ? suspendReason : "",
        }),
      });
      await Promise.all([loadUsers(), inspectUser(userId)]);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
          <p className="text-sm text-slate-600">
            Search by phone, name, email, or ID and view full user timeline.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadUsers();
          }}
          className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4"
        >
          <div className="relative min-w-0 w-full flex-1 sm:min-w-60">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search phone (+91...), name, or user ID"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Search
          </button>
        </form>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-3">
            {loading ? (
              <p className="py-8 text-center text-sm text-slate-500">Loading users...</p>
            ) : users.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No users found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2 pr-3">User</th>
                      <th className="py-2 pr-3">Saved</th>
                      <th className="py-2 pr-3">Streak</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-slate-900">
                            {u.name || "Unnamed"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {u.phone || u.email || "No contact"}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-emerald-700">
                          {formatINR(u.totalSaved)}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-700">
                          {u.currentStreak}d
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                              u.status === "suspended"
                                ? "bg-red-100 text-red-700"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            onClick={() => inspectUser(u.id)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Timeline
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
            {!selectedDetail ? (
              <p className="py-10 text-center text-sm text-slate-500">
                Select a user to inspect profile, goals, transactions, streaks, milestones, and timeline.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-slate-900">
                      {selectedDetail.user.name || "Unnamed User"}
                    </h2>
                    {selectedDetail.user.masked && (
                      <button
                        type="button"
                        onClick={async () => {
                          const reason = window.prompt("Enter reason to unmask PII:");
                          if (!reason || reason.trim().length < 3) return;
                          try {
                            const res = await adminFetch(
                              `/users/${selectedDetail.user.id}/unmask`,
                              {
                                method: "POST",
                                body: JSON.stringify({ reason }),
                              }
                            );
                            setSelectedDetail({
                              ...selectedDetail,
                              user: {
                                ...selectedDetail.user,
                                phone: res.phone,
                                email: res.email,
                                masked: false,
                              },
                            });
                          } catch (err) {
                            setError(err.message);
                          }
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Unmask PII
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {selectedDetail.user.phone} • ID: {selectedDetail.user.id}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Streak: {selectedDetail.streak.currentStreak}d (best{" "}
                    {selectedDetail.streak.longestStreak}d) • Goals:{" "}
                    {selectedDetail.goals.length} • Badges:{" "}
                    {selectedDetail.milestones.length}
                  </p>
                </div>

                {selectedDetail.user.status === "active" ? (
                  <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/70 p-3">
                    <input
                      type="text"
                      placeholder="Reason for suspension..."
                      value={suspendReason}
                      onChange={(e) => setSuspendReason(e.target.value)}
                      className="w-full rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleStatusChange(selectedDetail.user.id, "suspended")
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-600 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Suspend User
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="text-xs text-amber-900">
                      Suspended: {selectedDetail.user.suspendedReason || "No reason"}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        handleStatusChange(selectedDetail.user.id, "active")
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Reactivate User
                    </button>
                  </div>
                )}

                <div>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    Unified Timeline
                  </h3>
                  <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
                    {selectedDetail.timeline.map((ev, idx) => (
                      <li
                        key={`${ev.kind}-${idx}`}
                        className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {ev.title}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatShortDate(ev.timestamp)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-slate-600">{ev.detail}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
