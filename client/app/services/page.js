"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { usePublicCms } from "@/lib/cms";

export default function ServicesPage() {
  const { site, sections } = usePublicCms();
  const banner = site.pageBanners?.services || {};
  const services = sections.service || [];
  const mediaItems = sections.media || [];

  return (
    <PublicShell site={site}>
      <main className="mx-auto max-w-6xl space-y-10 px-5 py-12">
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79]/10 px-3 py-1 text-xs font-semibold text-[#1B7F79]">
            <Sparkles className="h-3.5 w-3.5 text-[#E3A008]" />
            Services &amp; Products
          </span>
          <h1 className="mt-4 text-3xl font-extrabold text-[#0B3C5D] sm:text-4xl">
            {banner.title || "Products, Plans & Savings Solutions"}
          </h1>
          <p className="mt-2.5 max-w-2xl text-base text-[#5F6C7B]">
            {banner.subtitle ||
              "Everything you need to start from ₹10, automate spare-change round-ups, and grow into regulated asset buckets."}
          </p>
          <MediaBlock
            imageUrl={banner.bannerImageUrl}
            videoUrl={banner.videoUrl}
            alt="MicroSave Services"
            className="mt-6"
          />
        </section>

        <section className="grid gap-6 md:grid-cols-3">
          {services.map((srv) => (
            <div
              key={srv.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-[11px] font-bold text-[#0B3C5D]">
                    {srv.category || "Product"}
                  </span>
                  {srv.meta?.badge && (
                    <span className="rounded-full bg-[#E3A008]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#0B3C5D]">
                      {srv.meta.badge}
                    </span>
                  )}
                </div>

                <h2 className="mt-4 text-xl font-bold text-[#0B3C5D]">
                  {srv.title}
                </h2>
                {srv.meta?.priceLabel && (
                  <p className="mt-2 text-2xl font-extrabold text-[#1B7F79]">
                    {srv.meta.priceLabel}
                    {srv.meta?.billingCycle && (
                      <span className="ml-1.5 text-xs font-medium text-[#5F6C7B]">
                        / {srv.meta.billingCycle}
                      </span>
                    )}
                  </p>
                )}

                <p className="mt-3 text-sm font-medium text-[#1F2933]">
                  {srv.summary}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#5F6C7B]">
                  {srv.body}
                </p>

                <MediaBlock
                  imageUrl={srv.imageUrl}
                  videoUrl={srv.videoUrl}
                  alt={srv.title}
                  className="mt-4"
                />

                {Array.isArray(srv.meta?.features) &&
                  srv.meta.features.length > 0 && (
                    <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-[#1F2933]">
                      {srv.meta.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B7F79]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>

              <Link
                href={srv.meta?.ctaHref || "/login"}
                className="mt-6 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0B3C5D] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95"
              >
                {srv.meta?.ctaLabel || "Get Started"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </section>

        {mediaItems.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#0B3C5D]">
              Product Walkthroughs &amp; Media
            </h2>
            <div className="grid gap-5 md:grid-cols-2">
              {mediaItems.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <h3 className="text-base font-bold text-[#0B3C5D]">
                    {m.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#5F6C7B]">{m.summary || m.body}</p>
                  <MediaBlock
                    imageUrl={m.imageUrl}
                    videoUrl={m.videoUrl}
                    alt={m.title}
                    className="mt-3"
                  />
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </PublicShell>
  );
}
