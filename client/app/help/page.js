"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Search, HelpCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import FeedbackWidget from "@/components/FeedbackWidget";

const STARTER_FAQS = [
  {
    id: "faq-1",
    type: "faq",
    title: "How does MicroSave work in the MVP?",
    body: "You can create named savings goals, save starting from ₹10 with one tap, build daily streaks, and unlock milestone badges. In the MVP phase, balances are simulated—MicroSave does not hold real money directly.",
  },
  {
    id: "faq-2",
    type: "faq",
    title: "What happens if I miss a saving day?",
    body: "Your saved money is always 100% safe. If you have a Streak Freeze token (earned at 7-day and 30-day streaks), your streak can be protected; otherwise you can start a fresh streak anytime without penalty.",
  },
  {
    id: "faq-3",
    type: "help",
    title: "Grievance Redressal & Support",
    body: "For payment or privacy queries, contact support@microsave.in. Standard ticket target response: within 4 business hours; payment queries: within 1 business hour.",
  },
];

export default function HelpPage() {
  const [articles, setArticles] = useState(STARTER_FAQS);
  const [query, setQuery] = useState("");

  useEffect(() => {
    apiFetch("/help/articles", {}, { auth: false })
      .then((data) => {
        setArticles(data.items?.length ? data.items : STARTER_FAQS);
      })
      .catch(() => setArticles(STARTER_FAQS));
  }, []);

  const filtered = articles.filter(
    (item) =>
      !query.trim() ||
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.body.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-10 text-[#1F2933]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-6 w-6 text-[#1B7F79]" />
          <h1 className="text-2xl font-bold text-[#0B3C5D]">Help & FAQs</h1>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex min-h-[40px] items-center rounded-lg px-2 text-sm font-semibold text-[#1B7F79] hover:underline"
        >
          ← Back to App
        </Link>
      </div>

      <div className="relative mt-6">
        <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#5F6C7B]" />
        <input
          type="text"
          placeholder="Search help articles..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-[#1B7F79] focus:outline-none"
        />
      </div>

      <div className="mt-6 space-y-4">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <span className="rounded bg-[#EEF4F8] px-2 py-0.5 text-[11px] font-bold uppercase text-[#0B3C5D]">
              {item.type}
            </span>
            <h2 className="mt-2 text-base font-bold text-[#0B3C5D]">
              {item.title}
            </h2>
            <p className="mt-1.5 whitespace-pre-wrap text-sm text-[#5F6C7B]">
              {item.body}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-8">
        <FeedbackWidget page="/help" />
      </div>
    </main>
  );
}
