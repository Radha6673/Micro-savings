"use client";

import { useState } from "react";
import Link from "next/link";
import { Flame, Snowflake, Sparkles, Trophy, Plus } from "lucide-react";
import ProgressRing from "@/components/ProgressRing";

const QUICK_AMOUNTS = [10, 20, 50];
const GOAL_TARGET = 30000;
const BASE_SAVED = 20400;

export default function HeroPreviewCard() {
  const [added, setAdded] = useState(0);
  const [streak, setStreak] = useState(7);

  const saved = BASE_SAVED + added;
  const percent = Math.min(100, Math.round((saved / GOAL_TARGET) * 100));

  function handlePreviewSave(amount) {
    setAdded((prev) => prev + amount);
    if (added === 0) {
      setStreak(8);
    }
  }

  return (
    <div className="relative rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-[#0B3C5D]/5">
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B3C5D] text-xs font-bold text-white">
            ₹
          </span>
          <div>
            <p className="text-xs font-bold text-[#0B3C5D]">Habit Preview</p>
            <p className="text-[11px] text-[#5F6C7B]">
              Try tapping a quick-save below
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4F8] px-3 py-1 text-xs font-semibold text-[#0B3C5D]">
          <Flame className="h-3.5 w-3.5 text-[#E3A008]" />
          <span>{streak}-day streak</span>
        </div>
      </div>

      {/* Main goal progress card */}
      <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl bg-[#EEF4F8]/80 p-4">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#1B7F79]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#1B7F79]">
            <Sparkles className="h-3 w-3" />
            Goal-Gradient Active
          </span>
          <h2 className="mt-2 text-base font-bold text-[#0B3C5D]">
            Bike Fund
          </h2>
          <p className="mt-0.5 text-2xl font-extrabold text-[#0B3C5D]">
            ₹{saved.toLocaleString("en-IN")}
            <span className="ml-1.5 text-xs font-medium text-[#5F6C7B]">
              / ₹{GOAL_TARGET.toLocaleString("en-IN")}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#5F6C7B]">
            Only ₹{(GOAL_TARGET - saved).toLocaleString("en-IN")} left to reach
            your goal
          </p>
        </div>
        <ProgressRing percent={percent} size={78} strokeWidth={7} />
      </div>

      {/* Interactive quick-save buttons */}
      <div className="mt-5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#0B3C5D]">
            One-tap quick save
          </span>
          {added > 0 && (
            <button
              type="button"
              onClick={() => {
                setAdded(0);
                setStreak(7);
              }}
              className="font-medium text-[#1B7F79] hover:underline"
            >
              Reset preview
            </button>
          )}
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2.5">
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => handlePreviewSave(amt)}
              className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-bold text-[#0B3C5D] transition hover:border-[#1B7F79] hover:bg-[#1B7F79]/5 active:scale-[0.98]"
            >
              <Plus className="h-3.5 w-3.5 text-[#1B7F79]" />₹{amt}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom behavioural badges */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E3A008]/25 bg-[#E3A008]/10 px-4 py-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-[#0B3C5D]">
          <Trophy className="h-4 w-4 text-[#E3A008]" />
          <span>
            {added > 0
              ? `+₹${added} saved in preview — habit streak boosted!`
              : "STREAK_7 milestone unlocked"}
          </span>
        </div>
        <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5F6C7B]">
          <Snowflake className="h-3.5 w-3.5 text-[#1B7F79]" />
          <span>2 freezes</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-[#5F6C7B]">
        <span>Simulated MVP preview</span>
        <Link
          href="/login"
          className="font-semibold text-[#1B7F79] hover:underline"
        >
          Start your real goal →
        </Link>
      </div>
    </div>
  );
}
