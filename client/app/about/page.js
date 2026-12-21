"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Award, Compass, History, Users } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { usePublicCms } from "@/lib/cms";

export default function AboutPage() {
  const { site } = usePublicCms();
  const banner = site.pageBanners?.about || {};

  return (
    <PublicShell site={site}>
      <main className="mx-auto max-w-6xl space-y-12 px-5 py-12">
        {/* Banner */}
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79]/10 px-3 py-1 text-xs font-semibold text-[#1B7F79]">
            About {site.companyName}
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold tracking-tight text-[#0B3C5D] sm:text-4xl">
            {banner.title || "Making Saving Feel Small, Calm & Achievable"}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-[#5F6C7B]">
            {banner.subtitle || site.background}
          </p>
          <MediaBlock
            imageUrl={banner.bannerImageUrl}
            videoUrl={banner.videoUrl}
            alt="About MicroSave"
            className="mt-6"
          />
        </section>

        {/* Background, Mission & Vision */}
        <section className="grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <Compass className="h-5 w-5 text-[#1B7F79]" />
            <h2 className="mt-3 text-lg font-bold text-[#0B3C5D]">Our Vision</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5F6C7B]">
              {site.vision}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <Award className="h-5 w-5 text-[#E3A008]" />
            <h2 className="mt-3 text-lg font-bold text-[#0B3C5D]">Our Mission</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5F6C7B]">
              {site.mission}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <History className="h-5 w-5 text-[#0B3C5D]" />
            <h2 className="mt-3 text-lg font-bold text-[#0B3C5D]">Background</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5F6C7B]">
              {site.background}
            </p>
          </div>
        </section>

        {/* Achievements */}
        <section className="rounded-2xl bg-[#0B3C5D] p-8 text-white">
          <h2 className="text-xl font-bold">Key Milestones &amp; Achievements</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(site.achievements || []).map((a) => (
              <div key={a.label} className="rounded-2xl bg-white/10 p-5">
                <p className="text-2xl font-extrabold text-[#E3A008]">{a.value}</p>
                <p className="mt-1 text-xs font-medium text-slate-200">{a.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Journey */}
        <section className="rounded-2xl border border-slate-200 bg-white p-7">
          <h2 className="text-xl font-bold text-[#0B3C5D]">Our Journey</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {(site.journey || []).map((step) => (
              <div
                key={`${step.year}-${step.title}`}
                className="rounded-2xl border border-slate-200/80 bg-[#EEF4F8]/60 p-5"
              >
                <span className="inline-block rounded-full bg-[#0B3C5D] px-3 py-1 text-xs font-bold text-white">
                  {step.year}
                </span>
                <h3 className="mt-3 text-base font-bold text-[#0B3C5D]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm text-[#5F6C7B]">{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Team */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#1B7F79]" />
              <h2 className="text-2xl font-extrabold text-[#0B3C5D]">
                Meet the Team
              </h2>
            </div>
            <Link
              href="/careers"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1B7F79] hover:underline"
            >
              Join our team <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(site.team || []).map((member) => (
              <div
                key={member.name}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                {member.imageUrl ? (
                  <Image
                    src={member.imageUrl}
                    alt={member.name}
                    width={64}
                    height={64}
                    unoptimized
                    className="h-14 w-14 rounded-2xl object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1B7F79]/10 text-lg font-extrabold text-[#1B7F79]">
                    {member.name?.slice(0, 1) || "M"}
                  </div>
                )}
                <h3 className="mt-4 text-base font-bold text-[#0B3C5D]">
                  {member.name}
                </h3>
                <p className="text-xs font-semibold text-[#1B7F79]">
                  {member.role}
                </p>
                <p className="mt-2 text-sm text-[#5F6C7B]">{member.bio}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
