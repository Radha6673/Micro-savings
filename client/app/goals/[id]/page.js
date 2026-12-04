"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Coins, Pause, Play, Archive } from "lucide-react";
import AppShell from "@/components/AppShell";
import ProgressRing from "@/components/ProgressRing";
import { apiFetch } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

export default function GoalDetailPage() {
  const params = useParams();
  const router = useRouter();
  const goalId = params?.id;

  const [goal, setGoal] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDetail = useCallback(async () => {
    if (!goalId) return;
    setLoading(true);
    try {
      const data = await apiFetch(`/goals/${goalId}`);
      setGoal(data.goal);
      setTransactions(data.transactions || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [goalId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function updateStatus(status) {
    try {
      await apiFetch(`/goals/${goal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (status === "archived") {
        router.replace("/goals");
        return;
      }
      await loadDetail();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          href="/goals"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B7F79] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Goals
        </Link>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B42318]">
            {error}
          </div>
        )}

        {loading || !goal ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
            {loading ? "Loading goal details..." : "Goal not found."}
          </div>
        ) : (
          <>
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center gap-5">
                <ProgressRing percent={goal.progressPercent} size={88} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-bold text-[#0B3C5D]">
                      {goal.title}
                    </h1>
                    <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-xs font-semibold capitalize text-[#0B3C5D]">
                      {goal.status}
                    </span>
                  </div>
                  <p className="mt-1 text-base font-semibold text-[#1F2933]">
                    {formatINR(goal.savedAmount)} of {formatINR(goal.targetAmount)}
                  </p>
                  {goal.projectedDate && (
                    <p className="mt-1 text-xs font-medium text-[#1B7F79]">
                      Projected completion: {formatShortDate(goal.projectedDate)}
                    </p>
                  )}
                  {goal.nudge && (
                    <p className="mt-1 text-xs font-semibold text-[#1B7F79]">
                      {goal.nudge}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {goal.status === "active" && (
                  <Link
                    href={`/save?goalId=${goal.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#E3A008] px-5 py-2 text-xs font-bold text-[#0B3C5D]"
                  >
                    <Coins className="h-4 w-4" />
                    Add to Goal
                  </Link>
                )}
                {goal.status !== "completed" && goal.status !== "archived" && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStatus(goal.status === "paused" ? "active" : "paused")
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-[#5F6C7B] hover:bg-slate-50"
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
                {goal.status !== "archived" && (
                  <button
                    type="button"
                    onClick={() => updateStatus("archived")}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-[#5F6C7B] hover:bg-slate-50"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </button>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="mb-3 text-base font-bold text-[#0B3C5D]">
                Contribution History
              </h2>
              {transactions.length === 0 ? (
                <p className="text-sm text-[#5F6C7B]">
                  No contributions made to this goal yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-medium capitalize text-[#1F2933]">
                          {tx.type} ({tx.status})
                        </p>
                        <p className="text-xs text-[#5F6C7B]">
                          {formatShortDate(tx.createdAt)}
                        </p>
                      </div>
                      <span className="font-bold text-[#1B7F79]">
                        +{formatINR(tx.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
