"use client";

import Link from "next/link";
import { ArrowRight, Star, Trophy } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { usePublicCms } from "@/lib/cms";

export default function ReviewsPage() {
  const { site, sections } = usePublicCms();
  const banner = site.pageBanners?.reviews || {};
  const testimonials = sections.testimonial || [];

  return (
    <PublicShell site={site}>
      <main className="mx-auto max-w-6xl space-y-10 px-5 py-12">
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3A008]/15 px-3 py-1 text-xs font-semibold text-[#0B3C5D]">
            <Trophy className="h-3.5 w-3.5 text-[#E3A008]" />
            Testimonials &amp; Saver Reviews
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-[#0B3C5D] sm:text-4xl">
            {banner.title || "Real Stories from Everyday Savers"}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-[#5F6C7B]">
            {banner.subtitle}
          </p>
          <MediaBlock
            imageUrl={banner.bannerImageUrl}
            videoUrl={banner.videoUrl}
            alt="MicroSave Reviews"
            className="mt-5"
          />
        </section>

        <section className="grid gap-6 md:grid-cols-3">
          {testimonials.map((t) => {
            const stars = Number(t.meta?.rating || 5);
            return (
              <div
                key={t.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5 text-[#E3A008]">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-4 w-4 ${
                            n <= stars ? "fill-[#E3A008]" : "text-slate-200"
                          }`}
                        />
                      ))}
                    </div>
                    {t.meta?.highlight && (
                      <span className="rounded-full bg-[#1B7F79]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#1B7F79]">
                        {t.meta.highlight}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-4 text-base font-bold text-[#0B3C5D]">
                    {t.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#5F6C7B]">
                    {t.body}
                  </p>
                  <MediaBlock
                    imageUrl={t.imageUrl}
                    videoUrl={t.videoUrl}
                    alt={t.title}
                    className="mt-4"
                  />
                </div>

                <div className="mt-5 border-t border-slate-100 pt-3 text-xs">
                  <p className="font-bold text-[#0B3C5D]">
                    {t.meta?.authorName || "Verified Saver"}
                  </p>
                  <p className="text-[#5F6C7B]">
                    {t.meta?.authorRole || t.category}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#1B7F79]/25 bg-white p-7">
          <div>
            <h2 className="text-lg font-bold text-[#0B3C5D]">
              Already saving with {site.companyName}?
            </h2>
            <p className="text-sm text-[#5F6C7B]">
              Share your rating, habit story, or feature wish directly with our team.
            </p>
          </div>
          <Link
            href="/help#feedback"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95"
          >
            Submit Your Review <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      </main>
    </PublicShell>
  );
}
