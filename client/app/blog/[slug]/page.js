"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { fetchCmsBlogPost, usePublicCms } from "@/lib/cms";
import { formatShortDate } from "@/lib/format";

export default function BlogDetailPage() {
  const params = useParams();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;
  const { site } = usePublicCms();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!slug) return;
    fetchCmsBlogPost(slug)
      .then(setPost)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <PublicShell site={site}>
      <main className="mx-auto max-w-3xl px-5 py-12">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B7F79] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Blog &amp; Insights
        </Link>

        {loading ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-[#5F6C7B]">
            Loading article...
          </div>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            {error}
          </div>
        ) : (
          <article className="mt-6 rounded-3xl border border-slate-200 bg-white p-7 shadow-xs sm:p-10">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[#EEF4F8] px-3 py-1 font-bold text-[#0B3C5D]">
                {post.category || "Insights"}
              </span>
              <span className="text-[#5F6C7B]">
                {post.meta?.authorName || "MicroSave Team"} •{" "}
                {post.meta?.readTime || "3 min read"} •{" "}
                {formatShortDate(post.updatedAt)}
              </span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold text-[#0B3C5D]">
              {post.title}
            </h1>
            {post.summary && (
              <p className="mt-3 text-base font-medium text-[#5F6C7B]">
                {post.summary}
              </p>
            )}

            <MediaBlock
              imageUrl={post.imageUrl}
              videoUrl={post.videoUrl}
              alt={post.title}
              className="mt-6"
            />

            <div className="mt-6 whitespace-pre-wrap text-sm leading-relaxed text-[#1F2933]">
              {post.body}
            </div>
          </article>
        )}
      </main>
    </PublicShell>
  );
}
