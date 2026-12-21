"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building2, Handshake } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { usePublicCms } from "@/lib/cms";

export default function PartnersPage() {
  const { site, sections } = usePublicCms();
  const banner = site.pageBanners?.partners || {};
  const partners = sections.partner || [];

  return (
    <PublicShell site={site}>
      <main className="mx-auto max-w-6xl space-y-10 px-5 py-12">
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79]/10 px-3 py-1 text-xs font-semibold text-[#1B7F79]">
            <Handshake className="h-3.5 w-3.5" />
            Clients, Partners &amp; Strategic Alliances
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-[#0B3C5D] sm:text-4xl">
            {banner.title || "Our Clients, Partners & Alliances"}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-[#5F6C7B]">
            {banner.subtitle}
          </p>
          <MediaBlock
            imageUrl={banner.bannerImageUrl}
            videoUrl={banner.videoUrl}
            alt="MicroSave Partners"
            className="mt-5"
          />
        </section>

        <section className="grid gap-6 md:grid-cols-3">
          {partners.map((partner) => (
            <div
              key={partner.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  {partner.imageUrl ? (
                    <Image
                      src={partner.imageUrl}
                      alt={partner.title}
                      width={120}
                      height={48}
                      unoptimized
                      className="h-12 w-auto rounded-lg object-contain"
                    />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B3C5D]/10 text-[#0B3C5D]">
                      <Building2 className="h-6 w-6" />
                    </span>
                  )}
                  <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-[11px] font-bold text-[#0B3C5D]">
                    {partner.meta?.partnershipType || partner.category || "Partner"}
                  </span>
                </div>

                <h2 className="mt-4 text-lg font-bold text-[#0B3C5D]">
                  {partner.title}
                </h2>
                <p className="mt-2 text-sm font-medium text-[#1F2933]">
                  {partner.summary}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#5F6C7B]">
                  {partner.body}
                </p>
              </div>

              {partner.meta?.websiteUrl && (
                <a
                  href={partner.meta.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#1B7F79] hover:underline"
                >
                  Visit Partner <ArrowRight className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ))}
        </section>

        <section className="rounded-2xl bg-[#0B3C5D] p-8 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">
                Interested in partnering with {site.companyName}?
              </h2>
              <p className="mt-1 text-sm text-slate-200">
                We collaborate with AMCs, payment aggregators, campus communities,
                and fintech ecosystems.
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#E3A008] px-5 py-2.5 text-xs font-bold text-[#0B3C5D] hover:opacity-95"
            >
              Partner With Us <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
