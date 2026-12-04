import Link from "next/link";
import { Flame, Target, Trophy, Sparkles } from "lucide-react";

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: "Start with ₹10",
    desc: "Quick-save ₹10, ₹20, or ₹50 in one tap—saving feels small and effortless.",
  },
  {
    icon: Flame,
    title: "Daily Streaks",
    desc: "Build a saving habit with daily streak counters and milestone nudges.",
  },
  {
    icon: Target,
    title: "Commitment Goals",
    desc: "Name your goals like Bike or Emergency Fund and track progress rings.",
  },
  {
    icon: Trophy,
    title: "Variable Rewards",
    desc: "Unlock badges, levels, and confetti celebrations as you hit milestones.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-14">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          MVP • Behavioural Micro-Savings
        </span>
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Save small, build the habit, hit big goals.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-slate-600">
          MicroSave turns everyday ₹10 and ₹20 saves into lasting momentum using
          streaks, goal-gradient progress, and milestone rewards.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/login"
            className="rounded-full bg-[#1B7F79] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95"
          >
            Login with Phone + OTP
          </Link>
          <Link
            href="/dashboard"
            className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-[#0B3C5D] hover:bg-slate-100"
          >
            Open Dashboard
          </Link>
          <Link
            href="/admin/login"
            className="rounded-full bg-[#0B3C5D] px-6 py-3 text-sm font-semibold text-white hover:opacity-95"
          >
            Admin Panel
          </Link>
        </div>
        <div className="mt-4 flex justify-center gap-4 text-xs font-medium text-[#5F6C7B]">
          <Link href="/trust" className="hover:text-[#0B3C5D] hover:underline">
            Safety & Compliance
          </Link>
          <span>•</span>
          <Link href="/help" className="hover:text-[#0B3C5D] hover:underline">
            Help & FAQs
          </Link>
        </div>
      </div>

      <section className="mt-12 grid gap-4 sm:grid-cols-2">
        {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
          <div
            key={title}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{desc}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
