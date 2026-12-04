"use client";

import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch, getTokens } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export default function ActivityPage() {
  const [transactions, setTransactions] = useState([]);
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (type) params.set("type", type);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const data = await apiFetch(`/savings/history?${params.toString()}`);
      setTransactions(data.transactions || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, type, from, to]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleDownloadCsv() {
    try {
      const { accessToken } = getTokens();
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`${API_BASE}/savings/statement?${params.toString()}`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (!res.ok) throw new Error("Failed to download statement");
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

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#0B3C5D]">
              Activity & Statements
            </h1>
            <p className="text-sm text-[#5F6C7B]">
              Filter your savings ledger and export CSV statements anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0B3C5D] px-4 py-2 text-xs font-semibold text-white"
          >
            <Download className="h-4 w-4" />
            Download CSV Statement
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B42318]">
            {error}
          </div>
        )}

        <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <select
            value={type}
            onChange={(e) => {
              setPage(1);
              setType(e.target.value);
            }}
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
            onChange={(e) => {
              setPage(1);
              setFrom(e.target.value);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setPage(1);
              setTo(e.target.value);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          {loading ? (
            <p className="py-8 text-center text-sm text-[#5F6C7B]">
              Loading transactions...
            </p>
          ) : transactions.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#5F6C7B]">
              No transactions found for the selected filters.
            </p>
          ) : (
            <>
              <ul className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#0B3C5D]">
                        {tx.goalTitle || "General Savings"}{" "}
                        <span className="ml-1 rounded bg-[#EEF4F8] px-2 py-0.5 text-[11px] font-medium capitalize text-[#5F6C7B]">
                          {tx.type}
                        </span>
                      </p>
                      <p className="text-xs text-[#5F6C7B]">
                        {formatShortDate(tx.createdAt)} • {tx.status}
                      </p>
                    </div>
                    <span className="font-bold text-[#1B7F79]">
                      +{formatINR(tx.amount)}
                    </span>
                  </li>
                ))}
              </ul>

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-[#5F6C7B]">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
