"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";
import { formatShortDate } from "@/lib/format";

export default function AdminContentPage() {
  const [items, setItems] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [type, setType] = useState("faq");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [version, setVersion] = useState("1.0");
  const [error, setError] = useState("");

  async function loadContent() {
    try {
      const data = await adminFetch("/content");
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadContent();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      await adminFetch("/content", {
        method: "POST",
        body: JSON.stringify({ type, slug, title, body, version }),
      });
      setSlug("");
      setTitle("");
      setBody("");
      await loadContent();
    } catch (err) {
      setError(err.message);
    }
  }

  async function bumpVersion(item) {
    const nextVersion = window.prompt("New version string:", item.version);
    if (!nextVersion) return;
    try {
      await adminFetch(`/content/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ version: nextVersion }),
      });
      await loadContent();
    } catch (err) {
      setError(err.message);
    }
  }

  const visible =
    typeFilter === "all" ? items : items.filter((i) => i.type === typeFilter);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Content & Legal Versioning
          </h1>
          <p className="text-sm text-slate-600">
            Manage FAQs, help articles, and versioned legal disclosures.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleCreate}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-slate-900">Add Content Item</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="faq">FAQ</option>
              <option value="help">Help Article</option>
              <option value="legal">Legal Document</option>
            </select>
            <input
              type="text"
              required
              placeholder="Slug (e.g. privacy-policy)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Version (e.g. 1.0)"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <input
            type="text"
            required
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={3}
            placeholder="Content body..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Publish Item
          </button>
        </form>

        <div className="flex gap-2">
          {["all", "faq", "help", "legal"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setTypeFilter(tab)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase ${
                typeFilter === tab
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {visible.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                    {item.type}
                  </span>
                  <span className="font-bold text-slate-900">{item.title}</span>
                  <span className="ml-2 font-mono text-xs text-slate-500">
                    v{item.version}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => bumpVersion(item)}
                  className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Update Version
                </button>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                {item.body}
              </p>
              <p className="mt-2 text-[11px] text-slate-400">
                Slug: {item.slug} • Updated {formatShortDate(item.updatedAt)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
