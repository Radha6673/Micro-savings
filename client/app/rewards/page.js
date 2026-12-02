"use client";

import { useEffect, useState } from "react";
import { Trophy, Lock, CheckCircle2, Flame } from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

export default function RewardsPage() {
  const [milestones, setMilestones] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [mData, dData] = await Promise.all([
          apiFetch("/milestones"),
          apiFetch("/dashboard"),
        ]);
        if (!active) return;
        setMilestones(mData.milestones || []);
        setDashboard(dData);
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

  const unlockedCount = milestones.filter((m) => m.achieved).length;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Rewards & Milestones
          </h1>
          <p className="text-sm text-slate-600">
            Earn badges and levels as you build consistency.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading milestones...
          </div>
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Unlocked
                </p>
                <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-slate-900">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  {unlockedCount} / {milestones.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Current Streak
                </p>
                <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-slate-900">
                  <Flame className="h-5 w-5 text-orange-500" />
                  {dashboard?.streak?.currentStreak || 0} days
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Total Saved
                </p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                  {formatINR(dashboard?.totalSaved || 0)}
                </p>
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2">
              {milestones.map((m) => (
                <div
                  key={m.code}
                  className={`rounded-2xl border p-5 transition ${
                    m.achieved
                      ? "border-emerald-200 bg-white shadow-xs"
                      : "border-slate-200 bg-slate-100/70 opacity-80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          m.achieved
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {m.achieved ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">
                          {m.title}
                        </h2>
                        <p className="text-xs text-slate-600">{m.description}</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                      {m.rewardType}
                    </span>
                  </div>

                  <div className="mt-3 text-[11px] font-medium text-slate-500">
                    {m.achieved
                      ? `Unlocked on ${formatShortDate(m.achievedAt)}`
                      : "Locked — keep saving to unlock"}
                  </div>
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
