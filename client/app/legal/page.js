"use client";

import Link from "next/link";
import { FileCheck2, ShieldCheck } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { usePublicCms } from "@/lib/cms";
import { formatShortDate } from "@/lib/format";

export default function LegalPage() {
  const { site, sections } = usePublicCms();
  const banner = site.pageBanners?.legal || {};
  const legalDocs = sections.legal || [];

  return (
    <PublicShell site={site}>
      <main className="mx-auto max-w-4xl space-y-8 px-5 py-12">
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B3C5D]/10 px-3 py-1 text-xs font-semibold text-[#0B3C5D]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1B7F79]" />
              Legal, Privacy &amp; Terms
            </span>
            <Link
              href="/trust"
              className="text-xs font-semibold text-[#1B7F79] hover:underline"
            >
              View Compliance Overview →
            </Link>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold text-[#0B3C5D] sm:text-4xl">
            {banner.title || "Privacy Policy, Terms & Disclosures"}
          </h1>
          <p className="mt-2 text-base text-[#5F6C7B]">{banner.subtitle}</p>
          <MediaBlock
            imageUrl={banner.bannerImageUrl}
            videoUrl={banner.videoUrl}
            alt="MicroSave Legal"
            className="mt-5"
          />
        </section>

        <section className="space-y-6">
          {legalDocs.map((doc) => (
            <article
              key={doc.id}
              id={doc.slug}
              className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-5 w-5 text-[#1B7F79]" />
                  <h2 className="text-xl font-bold text-[#0B3C5D]">
                    {doc.title}
                  </h2>
                </div>
                <span className="rounded-full bg-[#EEF4F8] px-3 py-1 font-mono text-[11px] font-semibold text-[#0B3C5D]">
                  v{doc.version || "1.0"} • Updated {formatShortDate(doc.updatedAt)}
                </span>
              </div>
              {doc.summary && (
                <p className="mt-3 text-sm font-medium text-[#5F6C7B]">
                  {doc.summary}
                </p>
              )}
              <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#1F2933]">
                {doc.body}
              </div>
            </article>
          ))}
        </section>
      </main>
    </PublicShell>
  );
}
