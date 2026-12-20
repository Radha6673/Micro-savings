import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Flame,
  HelpCircle,
  Lock,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import HeroPreviewCard from "@/components/HeroPreviewCard";

const PILLARS = [
  {
    icon: Coins,
    tag: "Frictionless Start",
    title: "Save ₹10, ₹20, or ₹50 in one tap",
    desc: "Skip complex forms. Every deposit feels small, calm, and effortless so you actually show up tomorrow.",
    accent: "bg-[#1B7F79]/10 text-[#1B7F79]",
  },
  {
    icon: Flame,
    tag: "Habit Continuity",
    title: "Daily streaks with zero guilt",
    desc: "Build daily momentum with streak counters and built-in streak freezes for busy days—never harsh penalties.",
    accent: "bg-[#E3A008]/15 text-[#B77900]",
  },
  {
    icon: Target,
    tag: "Goal-Gradient Effect",
    title: "Visual goals that keep you going",
    desc: "Name personal goals like Bike Fund or Emergency Cushion and watch live progress rings fill up step by step.",
    accent: "bg-[#0B3C5D]/10 text-[#0B3C5D]",
  },
  {
    icon: Trophy,
    tag: "Variable Rewards",
    title: "Milestones, badges & celebrations",
    desc: "Unlock starter milestones like FIRST_SAVE and STREAK_7, climb saver levels, and celebrate every win.",
    accent: "bg-[#1B7F79]/10 text-[#1B7F79]",
  },
];

const JOURNEY_STEPS = [
  {
    step: "01",
    title: "Pick a meaningful goal",
    desc: "Set a target amount and timeline that matters to your life—whether ₹5,000 for emergencies or ₹30,000 for a bike.",
  },
  {
    step: "02",
    title: "Make tiny daily saves",
    desc: "Tap ₹10 or ₹20 whenever you have a spare moment, or use automatic round-ups (₹187 spend → ₹3 saved) in Phase 2.",
  },
  {
    step: "03",
    title: "Watch streaks & badges compound",
    desc: "Gentle evening nudges, streak freezes, and milestone badges turn occasional saving into an automatic habit.",
  },
];

const SAVER_STORIES = [
  {
    quote:
      "“Starting with ₹10 felt so easy that I didn’t overthink it. Seven days later, checking my streak became my favourite evening routine.”",
    meta: "7-Day Streak • ₹1,200 saved this month",
    badge: "STREAK_7",
  },
  {
    quote:
      "“Seeing ‘You’re 80% there — just ₹200 more!’ pushed me to finish my Emergency Fund two weeks early.”",
    meta: "Goal Completed • Emergency Cushion",
    badge: "GOAL_COMPLETED",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#EEF4F8] text-[#1F2933]">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B3C5D] text-base font-extrabold text-white shadow-xs">
              ₹
            </span>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-[#0B3C5D]">
                MicroSave
              </span>
              <span className="hidden text-[11px] font-medium text-[#5F6C7B] sm:block">
                Behavioural Micro-Savings
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#5F6C7B] md:flex">
            <a href="#features" className="transition hover:text-[#0B3C5D]">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-[#0B3C5D]">
              How It Works
            </a>
            <Link href="/trust" className="transition hover:text-[#0B3C5D]">
              Safety
            </Link>
            <Link href="/help" className="transition hover:text-[#0B3C5D]">
              FAQs
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="hidden rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B3C5D] transition hover:bg-slate-100 sm:inline-flex"
            >
              Open Dashboard
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section (Bloom-inspired calm 12-col split) */}
        <section className="mx-auto max-w-6xl px-5 pt-12 pb-16 md:pt-16 md:pb-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#1B7F79]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1B7F79] shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-[#E3A008]" />
                Built for India • Start with just ₹10
              </span>

              <h1 className="mt-5 text-4xl font-extrabold leading-[1.12] tracking-tight text-[#0B3C5D] sm:text-5xl">
                Save small, build the habit,{" "}
                <span className="text-[#1B7F79]">hit big goals.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5F6C7B] sm:text-lg">
                Saving shouldn’t feel overwhelming. MicroSave turns everyday ₹10
                and ₹20 moments into steady momentum with behavioural streaks,
                goal-gradient progress, and rewarding milestones.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1B7F79] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                >
                  <span>Login with Phone + OTP</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-[#0B3C5D] transition hover:bg-slate-50"
                >
                  Open Dashboard
                </Link>
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0B3C5D] px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-95"
                >
                  Admin Panel
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#5F6C7B]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#1B7F79]" />
                  No lock-in or hidden fees
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Snowflake className="h-4 w-4 text-[#1B7F79]" />
                  Streak-freeze friendly
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-[#0B3C5D]" />
                  DPDP 2023 privacy-first
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <HeroPreviewCard />
            </div>
          </div>
        </section>

        {/* Philosophy & Quick Stats Strip */}
        <section className="border-y border-slate-200/80 bg-white/80">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-12 md:items-center">
            <div className="md:col-span-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1B7F79]">
                Why MicroSave Works
              </p>
              <h2 className="mt-1.5 text-2xl font-bold text-[#0B3C5D]">
                UX is the product—every next step feels small and calm.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5F6C7B]">
                Instead of asking for big monthly commitments, MicroSave uses
                gentle behavioural nudges so saving ₹10 today feels easier than
                skipping it.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 md:col-span-6">
              <div className="rounded-2xl border border-slate-200/80 bg-[#EEF4F8]/70 p-4 text-center">
                <p className="text-2xl font-extrabold text-[#0B3C5D]">₹10</p>
                <p className="mt-1 text-xs font-medium text-[#5F6C7B]">
                  Minimum quick save
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-[#EEF4F8]/70 p-4 text-center">
                <p className="text-2xl font-extrabold text-[#1B7F79]">8+</p>
                <p className="mt-1 text-xs font-medium text-[#5F6C7B]">
                  Habit milestones
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-[#EEF4F8]/70 p-4 text-center">
                <p className="text-2xl font-extrabold text-[#E3A008]">0%</p>
                <p className="mt-1 text-xs font-medium text-[#5F6C7B]">
                  Guilt or lock-in
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Core Habit Pillars */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1B7F79]">
                Behavioural Design
              </p>
              <h2 className="mt-1.5 text-3xl font-extrabold tracking-tight text-[#0B3C5D]">
                Designed to turn tiny saves into a lasting routine
              </h2>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B7F79] hover:underline"
            >
              <span>Preview the habit loop</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map(({ icon: Icon, tag, title, desc, accent }) => (
              <div
                key={title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-[#EEF4F8] px-2.5 py-1 text-[11px] font-semibold text-[#5F6C7B]">
                      {tag}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#0B3C5D]">
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5F6C7B]">
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3-Step Journey + Round-Up Teaser */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-5 pb-16">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xs sm:p-10">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3A008]/15 px-3 py-1 text-xs font-semibold text-[#0B3C5D]">
                  <TrendingUp className="h-3.5 w-3.5 text-[#E3A008]" />
                  Simple 3-Step Flow
                </span>
                <h2 className="mt-3 text-2xl font-extrabold text-[#0B3C5D] sm:text-3xl">
                  From spare change to real milestones
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#5F6C7B]">
                  Start manually today in the MVP. Upcoming phases batch
                  everyday round-ups (₹187 spend → ₹3 set aside) via regulated
                  UPI AutoPay & Gold MF partners.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3 lg:col-span-8">
                {JOURNEY_STEPS.map(({ step, title, desc }) => (
                  <div
                    key={step}
                    className="rounded-2xl border border-slate-200/70 bg-[#EEF4F8]/60 p-5"
                  >
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B3C5D] text-xs font-bold text-white">
                      {step}
                    </span>
                    <h3 className="mt-3.5 text-sm font-bold text-[#0B3C5D]">
                      {title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5F6C7B]">
                      {desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Social Proof + Trust & Safety Split */}
        <section className="mx-auto max-w-6xl px-5 pb-16">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {SAVER_STORIES.map((story) => (
                <div
                  key={story.badge}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6"
                >
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#1B7F79]/10 px-2.5 py-1 text-[11px] font-semibold text-[#1B7F79]">
                      <Trophy className="h-3 w-3 text-[#E3A008]" />
                      {story.badge}
                    </span>
                    <p className="mt-4 text-sm leading-relaxed text-[#1F2933]">
                      {story.quote}
                    </p>
                  </div>
                  <p className="mt-5 border-t border-slate-100 pt-3 text-xs font-semibold text-[#5F6C7B]">
                    {story.meta}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-[#0B3C5D] p-7 text-white lg:col-span-5">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#E3A008]">
                  <ShieldCheck className="h-4 w-4" />
                  Safety & Compliance First
                </div>
                <h2 className="mt-4 text-xl font-bold">
                  Transparent rules. Regulated-first design.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  MicroSave uses a simulated balance in MVP and does not hold
                  customer funds directly. Real-money flows are designed strictly
                  around SEBI/RBI-regulated partners and DPDP Act 2023 consent.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/trust"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0B3C5D] transition hover:bg-slate-100"
                >
                  Read Trust & Compliance
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/help"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Help & FAQs
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Conversion Card */}
        <section className="mx-auto max-w-6xl px-5 pb-16">
          <div className="rounded-3xl border border-[#1B7F79]/25 bg-white px-6 py-10 text-center shadow-sm sm:px-10">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1B7F79]">
              Ready in 10 Seconds
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-[#0B3C5D] sm:text-3xl">
              Start your ₹10 saving streak today
            </h2>
            <p className="mx-auto mt-2.5 max-w-lg text-sm text-[#5F6C7B]">
              Try the live MVP dashboard with 1-click demo login or sign in with
              your phone number.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full bg-[#1B7F79] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                Login & Preview Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/admin/login"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-[#EEF4F8] px-5 py-3 text-sm font-semibold text-[#0B3C5D] transition hover:bg-slate-200/70"
              >
                Open Admin Panel
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-6 text-xs text-[#5F6C7B] sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0B3C5D] text-xs font-bold text-white">
              ₹
            </span>
            <span className="font-semibold text-[#0B3C5D]">MicroSave</span>
            <span>• Made to make saving a habit.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <Link href="/login" className="hover:text-[#0B3C5D]">
              Login
            </Link>
            <Link href="/dashboard" className="hover:text-[#0B3C5D]">
              Dashboard
            </Link>
            <Link href="/trust" className="hover:text-[#0B3C5D]">
              Safety & Compliance
            </Link>
            <Link href="/help" className="hover:text-[#0B3C5D]">
              Help & FAQs
            </Link>
            <Link href="/help#feedback" className="hover:text-[#0B3C5D]">
              Feedback
            </Link>
            <Link href="/admin/login" className="hover:text-[#0B3C5D]">
              Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
