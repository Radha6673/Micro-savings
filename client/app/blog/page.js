"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Newspaper } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { usePublicCms } from "@/lib/cms";
import { formatShortDate } from "@/lib/format";

export default function BlogPage() {
  const { site, sections } = usePublicCms();
  const banner = site.pageBanners?.blog || {};
  const posts = sections.blog || [];
  const [categoryFilter, setCategoryFilter] = useState("all");

  const categories = [
    "all",
    ...Array.from(new Set(posts.map((p) => p.category).filter(Boolean))),
  ];

  const visible =
    categoryFilter === "all"
      ? posts
      : posts.filter((p) => p.category === categoryFilter);

  return (
    <PublicShell site={site}>
      <main className="mx-auto max-w-6xl space-y-8 px-5 py-12">
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79]/10 px-3 py-1 text-xs font-semibold text-[#1B7F79]">
            <Newspaper className="h-3.5 w-3.5" />
            Blog, Insights &amp; Company News
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-[#0B3C5D] sm:text-4xl">
            {banner.title || "MicroSave Insights & Announcements"}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-[#5F6C7B]">
            {banner.subtitle}
          </p>
          <MediaBlock
            imageUrl={banner.bannerImageUrl}
            videoUrl={banner.videoUrl}
            alt="MicroSave Blog"
            className="mt-5"
          />
        </section>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`inline-flex min-h-[40px] items-center rounded-full px-4 py-2 text-xs font-semibold capitalize transition ${
                categoryFilter === cat
                  ? "bg-[#0B3C5D] text-white"
                  : "border border-slate-200 bg-white text-[#5F6C7B] hover:text-[#0B3C5D]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <section className="grid gap-6 md:grid-cols-3">
          {visible.map((post) => (
            <article
              key={post.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-[11px] font-bold text-[#0B3C5D]">
                    {post.category || "Insights"}
                  </span>
                  {post.meta?.isAnnouncement && (
                    <span className="rounded-full bg-[#E3A008]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#0B3C5D]">
                      Announcement
                    </span>
                  )}
                </div>

                <MediaBlock
                  imageUrl={post.imageUrl}
                  videoUrl={post.videoUrl}
                  alt={post.title}
                  className="mt-4"
                />

                <h2 className="mt-4 text-lg font-bold text-[#0B3C5D]">
                  {post.title}
                </h2>
                <p className="mt-2 text-sm text-[#5F6C7B]">
                  {post.summary || post.body.slice(0, 140)}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="text-[#5F6C7B]">
                  {post.meta?.readTime || "3 min read"} •{" "}
                  {formatShortDate(post.updatedAt)}
                </span>
                <Link
                  href={`/blog/${post.slug}`}
                  className="inline-flex items-center gap-1 font-bold text-[#1B7F79] hover:underline"
                >
                  Read <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </section>
      </main>
    </PublicShell>
  );
}
