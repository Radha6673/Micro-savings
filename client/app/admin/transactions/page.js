"use client";

import { useCallback, useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";
import { formatINR, formatShortDate } from "@/lib/format";

export default function AdminTransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [failedCount, setFailedCount] = useState(0);
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTx = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (type) params.set("type", type);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const data = await adminFetch(`/transactions?${params.toString()}`);
      setTransactions(data.transactions || []);
      setFailedCount(data.summary?.failedCount || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status, type, from, to]);

  useEffect(() => {
    loadTx();
  }, [loadTx]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Transactions</h1>
            <p className="text-sm text-slate-600">
              Filter deposits, round-ups, withdrawals, and inspect failed items.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStatus(status === "failed" ? "" : "failed")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              status === "failed"
                ? "bg-red-600 text-white"
                : "border border-red-200 bg-red-50 text-red-700"
            }`}
          >
            Failed Items ({failedCount})
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>

          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Types</option>
            <option value="deposit">Deposit</option>
            <option value="roundup">Round-up</option>
            <option value="withdraw">Withdraw</option>
            <option value="gold_buy">Gold Buy</option>
          </select>

          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Loading transactions...
            </p>
          ) : transactions.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No transactions match the selected filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-4">User</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Goal</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-slate-900">
                          {tx.userName || "User"}
                        </p>
                        <p className="text-xs text-slate-500">{tx.userPhone}</p>
                      </td>
                      <td className="py-2.5 pr-4 capitalize text-slate-700">
                        {tx.type}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {tx.goalTitle || "General"}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">
                        {formatINR(tx.amount)}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            tx.status === "completed"
                              ? "bg-emerald-100 text-emerald-700"
                              : tx.status === "failed"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-xs text-slate-500">
                        {formatShortDate(tx.createdAt)}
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
