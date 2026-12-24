"use client";

import Link from "next/link";
import { useState } from "react";
import { HelpCircle, Search } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { usePublicCms } from "@/lib/cms";

export default function FaqsPage() {
  const { site, sections } = usePublicCms();
  const banner = site.pageBanners?.faqs || {};
  const faqs = sections.faq || [];
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const categories = [
    "all",
    ...Array.from(new Set(faqs.map((f) => f.category).filter(Boolean))),
  ];

  const visible = faqs.filter((item) => {
    const matchesCat = category === "all" || item.category === category;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.body.toLowerCase().includes(q) ||
      (item.summary || "").toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <PublicShell site={site}>
      <main className="mx-auto max-w-4xl space-y-8 px-5 py-12">
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79]/10 px-3 py-1 text-xs font-semibold text-[#1B7F79]">
            <HelpCircle className="h-3.5 w-3.5" />
            FAQs
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-[#0B3C5D] sm:text-4xl">
            {banner.title || "Frequently Asked Questions"}
          </h1>
          <p className="mt-2 text-base text-[#5F6C7B]">{banner.subtitle}</p>
          <MediaBlock
            imageUrl={banner.bannerImageUrl}
            videoUrl={banner.videoUrl}
            alt="MicroSave FAQs"
            className="mt-5"
          />
        </section>

        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#5F6C7B]" />
            <input
              type="text"
              placeholder="Search questions (e.g. streak, UPI AutoPay, Gold MF)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-[#1B7F79] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`inline-flex min-h-[40px] items-center rounded-full px-4 py-2 text-xs font-semibold capitalize ${
                  category === cat
                    ? "bg-[#0B3C5D] text-white"
                    : "border border-slate-200 bg-white text-[#5F6C7B]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <section className="space-y-3">
          {visible.map((faq) => (
            <div
              key={faq.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              {faq.category && (
                <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-[11px] font-bold text-[#0B3C5D]">
                  {faq.category}
                </span>
              )}
              <h2 className="mt-2.5 text-base font-bold text-[#0B3C5D]">
                {faq.title}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#5F6C7B]">
                {faq.body}
              </p>
            </div>
          ))}
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#1B7F79]/25 bg-white p-6">
          <div>
            <p className="text-sm font-bold text-[#0B3C5D]">
              Still have a question?
            </p>
            <p className="text-xs text-[#5F6C7B]">
              Reach our support team directly or submit feedback.
            </p>
          </div>
          <div className="flex gap-2.5">
            <Link
              href="/contact"
              className="rounded-full bg-[#1B7F79] px-4 py-2 text-xs font-semibold text-white"
            >
              Contact Support
            </Link>
            <Link
              href="/help#feedback"
              className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B3C5D]"
            >
              Give Feedback
            </Link>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
