"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Trophy,
  Lock,
  CheckCircle2,
  Flame,
  Users,
  Copy,
  Snowflake,
  Share2,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { formatINR, formatShortDate } from "@/lib/format";

export default function RewardsPage() {
  const [milestones, setMilestones] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [referralsData, setReferralsData] = useState(null);
  const [inviteInput, setInviteInput] = useState("");
  const [copied, setCopied] = useState("");
  const [refMessage, setRefMessage] = useState("");
  const [refError, setRefError] = useState("");
  const [applyingCode, setApplyingCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [mData, dData, rData] = await Promise.all([
        apiFetch("/milestones"),
        apiFetch("/dashboard"),
        apiFetch("/referrals"),
      ]);
      setMilestones(mData.milestones || []);
      setDashboard(dData);
      setReferralsData(rData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCopy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  function getInviteUrl() {
    const code = referralsData?.referralCode || "";
    if (typeof window === "undefined") return `/login?ref=${code}`;
    return `${window.location.origin}/login?ref=${code}`;
  }

  async function handleShareInvite() {
    const url = getInviteUrl();
    const code = referralsData?.referralCode || "";
    const shareText = `Join me on MicroSave and start saving from ₹10! Use my invite code ${code} so we both earn a bonus Streak Freeze: ${url}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Join MicroSave",
          text: shareText,
          url,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy(url, "link");
  }

  async function handleApplyCode(e) {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    setRefError("");
    setRefMessage("");
    setApplyingCode(true);
    try {
      const res = await apiFetch("/referrals/apply", {
        method: "POST",
        body: JSON.stringify({ code: inviteInput.trim() }),
      });
      setReferralsData({
        referralCode: res.referralCode,
        stats: res.stats,
        appliedReferral: res.appliedReferral,
        referrals: res.referrals,
      });
      setRefMessage(res.message);
      setInviteInput("");
      const dData = await apiFetch("/dashboard");
      setDashboard(dData);
    } catch (err) {
      setRefError(err.message);
    } finally {
      setApplyingCode(false);
    }
  }

  const unlockedCount = milestones.filter((m) => m.achieved).length;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0B3C5D]">
            Rewards, Milestones & Referrals
          </h1>
          <p className="text-sm text-[#5F6C7B]">
            Earn badges, saver levels, and bonus streak freezes as you build consistency.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
            Loading rewards...
          </div>
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-[#5F6C7B]">
                  Unlocked
                </p>
                <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-[#0B3C5D]">
                  <Trophy className="h-5 w-5 text-[#E3A008]" />
                  {unlockedCount} / {milestones.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-[#5F6C7B]">
                  Current Streak
                </p>
                <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-[#0B3C5D]">
                  <Flame className="h-5 w-5 text-[#E3A008]" />
                  {dashboard?.streak?.currentStreak || 0} days
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-[#5F6C7B]">
                  Streak Freezes
                </p>
                <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-[#1B7F79]">
                  <Snowflake className="h-5 w-5" />
                  {dashboard?.streak?.freezeCount || 0}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-[#5F6C7B]">
                  Total Saved
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[#1B7F79]">
                  {formatINR(dashboard?.totalSaved || 0)}
                </p>
              </div>
            </section>

            {/* Refer & Earn Card */}
            {referralsData && (
              <section className="rounded-2xl border border-[#1B7F79]/25 bg-white p-6 shadow-xs">
                <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-7">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79]/10 px-3 py-1 text-xs font-semibold text-[#1B7F79]">
                      <Users className="h-3.5 w-3.5" />
                      Invite Friends • Earn Streak Freezes
                    </span>
                    <h2 className="mt-3 text-lg font-bold text-[#0B3C5D]">
                      Share your invite code & both get +1 Streak Freeze
                    </h2>
                    <p className="mt-1 text-xs text-[#5F6C7B]">
                      When a friend signs up with your code and completes their first
                      save, you both receive +1 bonus Streak Freeze (up to 3).
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <div className="rounded-xl border border-dashed border-[#0B3C5D]/30 bg-[#EEF4F8] px-4 py-2 font-mono text-sm font-extrabold tracking-wider text-[#0B3C5D]">
                        {referralsData.referralCode}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(referralsData.referralCode, "code")
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B3C5D] hover:bg-slate-50"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copied === "code" ? "Copied Code!" : "Copy Code"}
                      </button>
                      <button
                        type="button"
                        onClick={handleShareInvite}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B7F79] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        {copied === "link" ? "Invite Link Copied!" : "Share Invite"}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-2xl bg-[#EEF4F8]/70 p-4 lg:col-span-5">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-white p-2.5">
                        <p className="text-lg font-extrabold text-[#0B3C5D]">
                          {referralsData.stats?.totalReferred || 0}
                        </p>
                        <p className="text-[11px] text-[#5F6C7B]">Invited</p>
                      </div>
                      <div className="rounded-xl bg-white p-2.5">
                        <p className="text-lg font-extrabold text-[#1B7F79]">
                          {referralsData.stats?.rewardedCount || 0}
                        </p>
                        <p className="text-[11px] text-[#5F6C7B]">Rewarded</p>
                      </div>
                      <div className="rounded-xl bg-white p-2.5">
                        <p className="text-lg font-extrabold text-[#E3A008]">
                          +{referralsData.stats?.freezesEarned || 0}
                        </p>
                        <p className="text-[11px] text-[#5F6C7B]">Freezes</p>
                      </div>
                    </div>

                    {referralsData.appliedReferral ? (
                      <div className="rounded-xl bg-white px-3 py-2.5 text-xs text-[#0B3C5D]">
                        Applied code{" "}
                        <strong className="font-mono">
                          {referralsData.appliedReferral.code}
                        </strong>{" "}
                        •{" "}
                        <span className="font-semibold text-[#1B7F79]">
                          {referralsData.appliedReferral.status === "rewarded"
                            ? "Bonus freeze unlocked!"
                            : "Save once to unlock your +1 freeze"}
                        </span>
                      </div>
                    ) : (
                      <form onSubmit={handleApplyCode} className="space-y-2">
                        <label className="block text-[11px] font-semibold text-[#5F6C7B]">
                          Have a friend&apos;s invite code?
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="e.g. MS7K9P2A"
                            value={inviteInput}
                            onChange={(e) =>
                              setInviteInput(e.target.value.toUpperCase())
                            }
                            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase focus:border-[#1B7F79] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={applyingCode || !inviteInput.trim()}
                            className="rounded-xl bg-[#0B3C5D] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
                          >
                            {applyingCode ? "..." : "Apply"}
                          </button>
                        </div>
                      </form>
                    )}

                    {refError && (
                      <p className="text-xs font-medium text-red-600">{refError}</p>
                    )}
                    {refMessage && (
                      <p className="text-xs font-medium text-[#1B7F79]">
                        {refMessage}
                      </p>
                    )}
                  </div>
                </div>

                {referralsData.referrals?.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#5F6C7B]">
                      Your Referrals
                    </p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {referralsData.referrals.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between rounded-xl bg-[#EEF4F8]/60 px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-[#0B3C5D]">
                            {r.friendName}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              r.status === "rewarded"
                                ? "bg-[#1B7F79]/10 text-[#1B7F79]"
                                : "bg-[#E3A008]/15 text-[#0B3C5D]"
                            }`}
                          >
                            {r.status === "rewarded" ? "+1 Freeze" : "Pending save"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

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
                        <h2 className="text-sm font-bold text-[#0B3C5D]">
                          {m.title}
                        </h2>
                        <p className="text-xs text-[#5F6C7B]">{m.description}</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                      {m.rewardType}
                    </span>
                  </div>

                  <div className="mt-3 text-[11px] font-medium text-[#5F6C7B]">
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
