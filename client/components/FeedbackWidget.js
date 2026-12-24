"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, MessageSquarePlus, Send, Star } from "lucide-react";
import { apiFetch, getTokens } from "@/lib/api";
import { formatShortDate } from "@/lib/format";

const CATEGORIES = [
  { value: "general", label: "General" },
  { value: "feature", label: "Feature Request" },
  { value: "ux", label: "App Experience" },
  { value: "payment", label: "Payments / UPI" },
  { value: "bug", label: "Bug Report" },
];

export default function FeedbackWidget({ page = "/help" }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState("general");
  const [message, setMessage] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [myFeedback, setMyFeedback] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState("");
  const [error, setError] = useState("");

  const loadMyFeedback = useCallback(async () => {
    const { accessToken } = getTokens();
    setIsLoggedIn(Boolean(accessToken));
    if (!accessToken) return;
    try {
      const data = await apiFetch("/feedback/my");
      setMyFeedback(data.feedback || []);
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    loadMyFeedback();
  }, [loadMyFeedback]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (message.trim().length < 5) {
      setError("Please write at least 5 characters.");
      return;
    }

    setError("");
    setSubmittedMsg("");
    setSubmitting(true);
    try {
      const payload = {
        category,
        rating,
        message: message.trim(),
        page,
        platform: "web",
      };
      if (!isLoggedIn && contactEmail.trim()) {
        payload.contactEmail = contactEmail.trim();
      }

      const data = await apiFetch(
        "/feedback",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        { auth: isLoggedIn }
      );

      setSubmittedMsg(data.message || "Thank you for your feedback!");
      setMessage("");
      setContactEmail("");
      await loadMyFeedback();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="feedback"
      className="space-y-5 rounded-2xl border border-[#1B7F79]/25 bg-white p-6 shadow-xs"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B7F79]/10 text-[#1B7F79]">
          <MessageSquarePlus className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-lg font-bold text-[#0B3C5D]">
            Share Feedback or Report an Issue
          </h2>
          <p className="text-xs text-[#5F6C7B]">
            Help us improve MicroSave — tell us what you love, what’s confusing,
            or what feature you want next.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {submittedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-[#1B7F79]/30 bg-[#1B7F79]/10 px-3.5 py-2.5 text-xs font-semibold text-[#0B3C5D]">
          <CheckCircle2 className="h-4 w-4 text-[#1B7F79]" />
          <span>{submittedMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Star Rating */}
        <div>
          <label className="block text-xs font-semibold text-[#5F6C7B]">
            Rate your experience
          </label>
          <div className="mt-1.5 flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-label={`Rate ${star} out of 5`}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg transition hover:scale-105 hover:bg-slate-50"
              >
                <Star
                  className={`h-6 w-6 ${
                    star <= rating
                      ? "fill-[#E3A008] text-[#E3A008]"
                      : "text-slate-300"
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 text-xs font-semibold text-[#0B3C5D]">
              {rating} / 5
            </span>
          </div>
        </div>

        {/* Category */}
        <div>
          <label className="block text-xs font-semibold text-[#5F6C7B]">
            Topic
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={`inline-flex min-h-[40px] items-center rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                  category === cat.value
                    ? "border-[#1B7F79] bg-[#1B7F79] text-white"
                    : "border-slate-200 bg-[#EEF4F8]/60 text-[#0B3C5D] hover:bg-slate-100"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {!isLoggedIn && (
          <div>
            <label className="block text-xs font-semibold text-[#5F6C7B]">
              Email <span className="font-normal text-slate-400">(optional, for reply)</span>
            </label>
            <input
              type="email"
              placeholder="you@example.com"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#5F6C7B]">
            Your Feedback
          </label>
          <textarea
            rows={3}
            required
            placeholder="Share your experience, suggestion, or bug details..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-full bg-[#1B7F79] px-5 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" />
          {submitting ? "Sending..." : "Submit Feedback"}
        </button>
      </form>

      {isLoggedIn && myFeedback.length > 0 && (
        <div className="border-t border-slate-100 pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F6C7B]">
            Your Recent Feedback
          </h3>
          <ul className="mt-2.5 space-y-2">
            {myFeedback.slice(0, 5).map((item) => (
              <li
                key={item.id}
                className="rounded-xl bg-[#EEF4F8]/60 px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold capitalize text-[#0B3C5D]">
                    {item.category} • {item.rating ? `${item.rating}★` : "No rating"}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      item.status === "resolved"
                        ? "bg-[#1B7F79]/10 text-[#1B7F79]"
                        : "bg-[#E3A008]/15 text-[#0B3C5D]"
                    }`}
                  >
                    {item.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-1 text-[#1F2933]">{item.message}</p>
                {item.adminNote && (
                  <p className="mt-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#1B7F79]">
                    Team response: {item.adminNote}
                  </p>
                )}
                <p className="mt-1 text-[10px] text-[#5F6C7B]">
                  {formatShortDate(item.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
