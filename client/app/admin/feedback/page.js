"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, MessageSquare, Star } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";
import { formatShortDate } from "@/lib/format";

const STATUS_OPTIONS = ["new", "in_review", "resolved", "closed"];
const CATEGORY_OPTIONS = ["", "general", "feature", "ux", "payment", "bug"];

export default function AdminFeedbackPage() {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    totalAll: 0,
    newCount: 0,
    inReviewCount: 0,
    resolvedCount: 0,
    avgRating: null,
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadFeedback = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (categoryFilter) params.set("category", categoryFilter);
      const qs = params.toString() ? `?${params.toString()}` : "";

      const data = await adminFetch(`/feedback${qs}`);
      setItems(data.feedback || []);
      setSummary(data.summary || {});

      const nextDrafts = {};
      for (const item of data.feedback || []) {
        nextDrafts[item.id] = {
          status: item.status,
          adminNote: item.adminNote || "",
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  async function handleSave(id) {
    const draft = drafts[id];
    if (!draft) return;
    setError("");
    setNotice("");
    setSavingId(id);
    try {
      await adminFetch(`/feedback/${id}`, {
        method: "PATCH",
        body: JSON.stringify(draft),
      });
      setNotice("Feedback updated.");
      await loadFeedback();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId("");
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Customer Feedback
            </h1>
            <p className="text-sm text-slate-600">
              Review user ratings, feature requests, and bug reports.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace("_", " ").toUpperCase()}
                </option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c || "all"} value={c}>
                  {c ? c.toUpperCase() : "All Topics"}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <span>{notice}</span>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Total Feedback
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {summary.totalAll || 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">
              New / Unread
            </p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600">
              {summary.newCount || 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Resolved
            </p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700">
              {summary.resolvedCount || 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Average Rating
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold text-slate-900">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
              {summary.avgRating ?? "—"}
            </p>
          </div>
        </section>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading feedback...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            <MessageSquare className="mx-auto mb-2 h-6 w-6 text-slate-400" />
            No feedback matching the selected filters.
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const draft = drafts[item.id] || {
                status: item.status,
                adminNote: item.adminNote || "",
              };

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                          {item.category}
                        </span>
                        {item.rating && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {item.rating}/5
                          </span>
                        )}
                        <span className="text-xs text-slate-500">
                          {item.userName || item.userPhone || item.contactEmail || "Anonymous visitor"}
                        </span>
                      </div>
                      <p className="mt-2.5 text-sm text-slate-900">
                        {item.message}
                      </p>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Page: {item.page} • Platform: {item.platform} •{" "}
                        {formatShortDate(item.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-12">
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.id]: { ...draft, status: e.target.value },
                        }))
                      }
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 sm:col-span-3"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s.replace("_", " ").toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Response / internal note (sent to user when resolved)"
                      value={draft.adminNote}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.id]: { ...draft, adminNote: e.target.value },
                        }))
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-xs sm:col-span-7"
                    />
                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={() => handleSave(item.id)}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:col-span-2"
                    >
                      {savingId === item.id ? "Saving..." : "Update"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
