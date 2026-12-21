"use client";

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
  Star,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import PublicShell from "@/components/PublicShell";
import HeroPreviewCard from "@/components/HeroPreviewCard";
import MediaBlock from "@/components/MediaBlock";
import { usePublicCms } from "@/lib/cms";

const JOURNEY_STEPS = [
  {
    step: "01",
    title: "Pick a meaningful goal",
    desc: "Set a target amount and timeline that matters to your life—whether ₹5,000 for emergencies or ₹30,000 for a bike.",
  },
  {
    step: "02",
    title: "Make tiny daily saves",
    desc: "Tap ₹10 or ₹20 whenever you have a spare moment, or sweep spare change automatically with UPI round-ups.",
  },
  {
    step: "03",
    title: "Watch streaks & badges compound",
    desc: "Gentle evening nudges, streak freezes, and milestone badges turn occasional saving into an automatic habit.",
  },
];

const DEFAULT_PILLARS = [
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

export default function HomePage() {
  const { site, sections } = usePublicCms();
  const hero = site.homeHero || {};
  const services = sections.service || [];
  const testimonials = sections.testimonial || [];
  const partners = sections.partner || [];

  return (
    <PublicShell site={site}>
      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-5 pt-12 pb-16 md:pt-16 md:pb-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#1B7F79]/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1B7F79] shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-[#E3A008]" />
                {hero.badge || "Built for India • Start with just ₹10"}
              </span>

              <h1 className="mt-5 text-4xl font-extrabold leading-[1.12] tracking-tight text-[#0B3C5D] sm:text-5xl">
                {hero.headline || "Save small, build the habit, hit big goals."}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5F6C7B] sm:text-lg">
                {hero.subheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1B7F79] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                >
                  <span>{hero.ctaText || "Login with Phone + OTP"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/services"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-[#0B3C5D] transition hover:bg-slate-50"
                >
                  Explore Offerings
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0B3C5D] px-5 py-3.5 text-sm font-semibold text-white transition hover:opacity-95"
                >
                  Open Dashboard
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

          {(hero.bannerImageUrl || hero.promoVideoUrl) && (
            <div className="mt-10">
              <MediaBlock
                imageUrl={hero.bannerImageUrl}
                videoUrl={hero.promoVideoUrl}
                alt={`${site.companyName} featured banner`}
              />
            </div>
          )}
        </section>

        {/* Vision & Quick Stats Strip */}
        <section className="border-y border-slate-200/80 bg-white/80">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-12 md:items-center">
            <div className="md:col-span-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1B7F79]">
                Our Vision
              </p>
              <h2 className="mt-1.5 text-2xl font-bold text-[#0B3C5D]">
                {site.tagline}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5F6C7B]">
                {site.vision}
              </p>
              <Link
                href="/about"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1B7F79] hover:underline"
              >
                Read our story &amp; team →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:col-span-6">
              {(site.achievements || []).slice(0, 4).map((ach) => (
                <div
                  key={ach.label}
                  className="rounded-2xl border border-slate-200/80 bg-[#EEF4F8]/70 p-4 text-center"
                >
                  <p className="text-xl font-extrabold text-[#0B3C5D]">
                    {ach.value}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-[#5F6C7B]">
                    {ach.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* USPs / Behavioural Pillars */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1B7F79]">
                Why {site.companyName}
              </p>
              <h2 className="mt-1.5 text-3xl font-extrabold tracking-tight text-[#0B3C5D]">
                Designed to turn tiny saves into a lasting routine
              </h2>
            </div>
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B7F79] hover:underline"
            >
              <span>View all products &amp; pricing</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(site.usps?.length ? site.usps : DEFAULT_PILLARS).map((usp, idx) => {
              const Icon = DEFAULT_PILLARS[idx % DEFAULT_PILLARS.length].icon;
              const accent = DEFAULT_PILLARS[idx % DEFAULT_PILLARS.length].accent;
              return (
                <div
                  key={usp.title}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-base font-bold text-[#0B3C5D]">
                      {usp.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5F6C7B]">
                      {usp.description || usp.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Key Offerings from CMS */}
        {services.length > 0 && (
          <section className="mx-auto max-w-6xl px-5 pb-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#1B7F79]">
                  Key Offerings
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-[#0B3C5D]">
                  Solutions built for every saving stage
                </h2>
              </div>
              <Link
                href="/services"
                className="text-xs font-semibold text-[#1B7F79] hover:underline"
              >
                Compare all plans →
              </Link>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {services.slice(0, 3).map((srv) => (
                <div
                  key={srv.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#0B3C5D]">
                        {srv.category || "Solution"}
                      </span>
                      {srv.meta?.priceLabel && (
                        <span className="text-xs font-bold text-[#1B7F79]">
                          {srv.meta.priceLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-[#0B3C5D]">
                      {srv.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#5F6C7B]">
                      {srv.summary || srv.body}
                    </p>
                  </div>
                  <Link
                    href={srv.meta?.ctaHref || "/services"}
                    className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#1B7F79] hover:underline"
                  >
                    {srv.meta?.ctaLabel || "Learn more"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3-Step Journey */}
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
                  Start manually today or automate spare-change round-ups via
                  regulated UPI AutoPay &amp; Gold MF partners.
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

        {/* Testimonials + Safety Split */}
        <section className="mx-auto max-w-6xl px-5 pb-16">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {testimonials.slice(0, 2).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6"
                >
                  <div>
                    <div className="flex items-center gap-1 text-[#E3A008]">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-3.5 w-3.5 ${
                            n <= (item.meta?.rating || 5)
                              ? "fill-[#E3A008]"
                              : "text-slate-200"
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-3 text-sm font-semibold text-[#0B3C5D]">
                      {item.title}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[#5F6C7B]">
                      {item.body}
                    </p>
                  </div>
                  <p className="mt-4 border-t border-slate-100 pt-3 text-xs font-semibold text-[#5F6C7B]">
                    {item.meta?.authorName || "Verified Saver"} •{" "}
                    {item.meta?.highlight || item.category}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-[#0B3C5D] p-7 text-white lg:col-span-5">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#E3A008]">
                  <ShieldCheck className="h-4 w-4" />
                  Safety &amp; Compliance First
                </div>
                <h2 className="mt-4 text-xl font-bold">
                  Transparent rules. Regulated-first design.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  MicroSave uses a simulated balance in MVP and does not hold
                  customer funds directly. Real-money flows follow SEBI/RBI
                  partner rules and DPDP Act 2023 privacy standards.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/legal"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0B3C5D] transition hover:bg-slate-100"
                >
                  Privacy &amp; Terms
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/faqs"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  FAQs
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Partners Strip */}
        {partners.length > 0 && (
          <section className="mx-auto max-w-6xl px-5 pb-14">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#1B7F79]">
                  Ecosystem &amp; Partners
                </p>
                <p className="text-sm font-semibold text-[#0B3C5D]">
                  Built alongside trusted payment &amp; asset partners
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {partners.slice(0, 3).map((p) => (
                  <span
                    key={p.id}
                    className="rounded-xl border border-slate-200 bg-[#EEF4F8]/70 px-3.5 py-2 text-xs font-bold text-[#0B3C5D]"
                  >
                    {p.title}
                  </span>
                ))}
                <Link
                  href="/partners"
                  className="text-xs font-bold text-[#1B7F79] hover:underline"
                >
                  All Partners →
                </Link>
              </div>
            </div>
          </section>
        )}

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
              Try the live MVP dashboard, explore our blog insights, or contact
              our team to learn more.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full bg-[#1B7F79] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                Login &amp; Preview Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-[#EEF4F8] px-5 py-3 text-sm font-semibold text-[#0B3C5D] transition hover:bg-slate-200/70"
              >
                Contact Us
              </Link>
            </div>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
