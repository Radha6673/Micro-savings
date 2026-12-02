"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export default function SavingsChart({ transactions = [] }) {
  const dailyMap = new Map();

  for (const tx of transactions) {
    if (tx.status !== "completed" || tx.type === "withdraw") continue;
    const date = new Date(tx.createdAt);
    if (Number.isNaN(date.getTime())) continue;
    const key = date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
    dailyMap.set(key, (dailyMap.get(key) || 0) + tx.amount);
  }

  const data = Array.from(dailyMap.entries())
    .map(([day, amount]) => ({ day, amount }))
    .reverse()
    .slice(-7);

  if (data.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
        Make your first quick-save to see your daily savings chart.
      </div>
    );
  }

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#64748b" }} />
          <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
          <Tooltip
            formatter={(value) => [`₹${value}`, "Saved"]}
            contentStyle={{
              borderRadius: "0.75rem",
              borderColor: "#e2e8f0",
              fontSize: "0.875rem",
            }}
          />
          <Bar dataKey="amount" fill="#059669" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
