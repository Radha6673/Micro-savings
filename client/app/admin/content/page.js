"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  Edit3,
  FileText,
  Globe,
  Mail,
  Plus,
  Trash2,
} from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";
import { formatShortDate } from "@/lib/format";

const CONTENT_TYPES = [
  { value: "service", label: "Services & Pricing" },
  { value: "blog", label: "Blog & Announcements" },
  { value: "career", label: "Careers" },
  { value: "partner", label: "Clients & Partners" },
  { value: "testimonial", label: "Testimonials" },
  { value: "faq", label: "FAQs" },
  { value: "legal", label: "Privacy & Terms" },
  { value: "media", label: "Media & Banners" },
  { value: "help", label: "Help Guides" },
];

const PAGE_BANNER_KEYS = [
  { key: "about", label: "About Us (/about)" },
  { key: "services", label: "Services (/services)" },
  { key: "blog", label: "Blog & Insights (/blog)" },
  { key: "careers", label: "Careers (/careers)" },
  { key: "contact", label: "Contact Us (/contact)" },
  { key: "partners", label: "Partners (/partners)" },
  { key: "reviews", label: "Reviews (/reviews)" },
  { key: "faqs", label: "FAQs (/faqs)" },
  { key: "legal", label: "Legal & Privacy (/legal)" },
];

const APPLICATION_STATUSES = ["new", "shortlisted", "interviewing", "rejected", "hired"];
const INQUIRY_STATUSES = ["new", "in_progress", "resolved"];

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function emptyContentForm(type = "service") {
  return {
    type,
    slug: "",
    title: "",
    summary: "",
    body: "",
    category: "",
    imageUrl: "",
    videoUrl: "",
    version: "1.0",
    sortOrder: 0,
    isPublished: true,
    price: "",
    billingNote: "",
    badge: "",
    featuresText: "",
    author: "",
    readTime: "",
    isAnnouncement: false,
    department: "",
    location: "",
    employmentType: "Full-time",
    stipendOrCtc: "",
    skillsText: "",
    partnerType: "Strategic Partner",
    websiteUrl: "",
    highlight: "",
    authorName: "",
    authorRole: "",
    city: "",
    rating: "5",
    savedAmount: "",
  };
}

function itemToForm(item) {
  const m = item.meta || {};
  return {
    type: item.type || "service",
    slug: item.slug || "",
    title: item.title || "",
    summary: item.summary || "",
    body: item.body || "",
    category: item.category || "",
    imageUrl: item.imageUrl || "",
    videoUrl: item.videoUrl || "",
    version: item.version || "1.0",
    sortOrder: Number(item.sortOrder || 0),
    isPublished: Boolean(item.isPublished),
    price: m.price || "",
    billingNote: m.billingNote || "",
    badge: m.badge || "",
    featuresText: Array.isArray(m.features) ? m.features.join("\n") : "",
    author: m.author || "",
    readTime: m.readTime || "",
    isAnnouncement: Boolean(m.isAnnouncement),
    department: m.department || "",
    location: m.location || "",
    employmentType: m.employmentType || "Full-time",
    stipendOrCtc: m.stipendOrCtc || "",
    skillsText: Array.isArray(m.skills) ? m.skills.join(", ") : "",
    partnerType: m.partnerType || "Strategic Partner",
    websiteUrl: m.websiteUrl || "",
    highlight: m.highlight || "",
    authorName: m.authorName || "",
    authorRole: m.authorRole || "",
    city: m.city || "",
    rating: String(m.rating || "5"),
    savedAmount: m.savedAmount || "",
  };
}

function formToMeta(form, baseMeta = {}) {
  const next = { ...(baseMeta || {}) };
  if (form.type === "service") {
    next.price = form.price.trim();
    next.billingNote = form.billingNote.trim();
    next.badge = form.badge.trim();
    next.features = form.featuresText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (form.type === "blog") {
    next.author = form.author.trim();
    next.readTime = form.readTime.trim();
    next.isAnnouncement = Boolean(form.isAnnouncement);
  } else if (form.type === "career") {
    next.department = form.department.trim();
    next.location = form.location.trim();
    next.employmentType = form.employmentType.trim();
    next.stipendOrCtc = form.stipendOrCtc.trim();
    next.skills = form.skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (form.type === "partner") {
    next.partnerType = form.partnerType.trim();
    next.websiteUrl = form.websiteUrl.trim();
    next.highlight = form.highlight.trim();
  } else if (form.type === "testimonial") {
    next.authorName = form.authorName.trim();
    next.authorRole = form.authorRole.trim();
    next.city = form.city.trim();
    next.rating = Math.min(5, Math.max(1, Number(form.rating || 5)));
    next.savedAmount = form.savedAmount.trim();
  }
  return next;
}

export default function AdminContentPage() {
  const [activeTab, setActiveTab] = useState("content");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Content CRUD state
  const [typeFilter, setTypeFilter] = useState("all");
  const [items, setItems] = useState([]);
  const [loadingContent, setLoadingContent] = useState(true);
  const [savingContent, setSavingContent] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(emptyContentForm("service"));

  // Site config state
  const [site, setSite] = useState(null);
  const [loadingSite, setLoadingSite] = useState(true);
  const [savingSite, setSavingSite] = useState(false);
  const [bannerKey, setBannerKey] = useState("about");

  // Applications & Inquiries state
  const [applications, setApplications] = useState([]);
  const [appStatusFilter, setAppStatusFilter] = useState("");
  const [appDrafts, setAppDrafts] = useState({});
  const [inquiries, setInquiries] = useState([]);
  const [inqStatusFilter, setInqStatusFilter] = useState("");
  const [inqDrafts, setInqDrafts] = useState({});
  const [savingRowId, setSavingRowId] = useState("");

  const loadContent = useCallback(async () => {
    setLoadingContent(true);
    try {
      const qs = typeFilter !== "all" ? `?type=${encodeURIComponent(typeFilter)}` : "";
      const data = await adminFetch(`/content${qs}`);
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingContent(false);
    }
  }, [typeFilter]);

  const loadSite = useCallback(async () => {
    setLoadingSite(true);
    try {
      const data = await adminFetch("/cms/site");
      setSite(data.site || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingSite(false);
    }
  }, []);

  const loadApplications = useCallback(async () => {
    try {
      const qs = appStatusFilter ? `?status=${encodeURIComponent(appStatusFilter)}` : "";
      const data = await adminFetch(`/cms/applications${qs}`);
      const list = data.applications || [];
      setApplications(list);
      const next = {};
      for (const a of list) {
        next[a.id] = { status: a.status, adminNote: a.adminNote || "" };
      }
      setAppDrafts(next);
    } catch (err) {
      setError(err.message);
    }
  }, [appStatusFilter]);

  const loadInquiries = useCallback(async () => {
    try {
      const qs = inqStatusFilter ? `?status=${encodeURIComponent(inqStatusFilter)}` : "";
      const data = await adminFetch(`/cms/inquiries${qs}`);
      const list = data.inquiries || [];
      setInquiries(list);
      const next = {};
      for (const q of list) {
        next[q.id] = { status: q.status, adminNote: q.adminNote || "" };
      }
      setInqDrafts(next);
    } catch (err) {
      setError(err.message);
    }
  }, [inqStatusFilter]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  useEffect(() => {
    loadSite();
  }, [loadSite]);

  useEffect(() => {
    if (activeTab === "applications") {
      loadApplications();
    } else if (activeTab === "inquiries") {
      loadInquiries();
    }
  }, [activeTab, loadApplications, loadInquiries]);

  function clearFeedback() {
    setError("");
    setNotice("");
  }

  async function handleContentSubmit(e) {
    e.preventDefault();
    clearFeedback();
    setSavingContent(true);

    const meta = formToMeta(form, editingItem?.meta);
    const payload = {
      type: form.type,
      title: form.title.trim(),
      summary: form.summary.trim(),
      body: form.body.trim(),
      category: form.category.trim(),
      imageUrl: form.imageUrl.trim(),
      videoUrl: form.videoUrl.trim(),
      version: form.version.trim() || "1.0",
      sortOrder: Number(form.sortOrder || 0),
      isPublished: Boolean(form.isPublished),
      meta,
    };

    try {
      if (editingItem) {
        await adminFetch(`/content/${editingItem.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice(`Updated "${payload.title}" and published changes to the live site.`);
      } else {
        payload.slug = (form.slug.trim() || slugify(form.title)).slice(0, 100);
        await adminFetch("/content", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setNotice(`Created "${payload.title}" (${payload.type}).`);
      }
      setEditingItem(null);
      setForm(emptyContentForm(typeFilter === "all" ? form.type : typeFilter));
      await loadContent();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingContent(false);
    }
  }

  async function handleTogglePublish(item) {
    clearFeedback();
    try {
      await adminFetch(`/content/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isPublished: !item.isPublished }),
      });
      setNotice(
        `${item.title} is now ${!item.isPublished ? "published live" : "hidden as draft"}.`
      );
      await loadContent();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteContent(item) {
    if (typeof window !== "undefined") {
      const ok = window.confirm(`Delete "${item.title}" permanently?`);
      if (!ok) return;
    }
    clearFeedback();
    try {
      await adminFetch(`/content/${item.id}`, { method: "DELETE" });
      if (editingItem?.id === item.id) {
        setEditingItem(null);
        setForm(emptyContentForm());
      }
      setNotice(`Deleted "${item.title}".`);
      await loadContent();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveSite(e) {
    e.preventDefault();
    if (!site) return;
    clearFeedback();
    setSavingSite(true);
    try {
      const payload = {
        companyName: site.companyName,
        tagline: site.tagline,
        vision: site.vision,
        mission: site.mission,
        background: site.background,
        homeHero: site.homeHero,
        usps: site.usps || [],
        achievements: site.achievements || [],
        journey: site.journey || [],
        team: site.team || [],
        contact: site.contact,
        pageBanners: site.pageBanners || {},
      };
      const res = await adminFetch("/cms/site", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setSite(res.site || site);
      setNotice("Saved site copy, hero media, team, and page banners to the live website.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingSite(false);
    }
  }

  async function handleSaveApplication(id) {
    clearFeedback();
    setSavingRowId(id);
    try {
      await adminFetch(`/cms/applications/${id}`, {
        method: "PATCH",
        body: JSON.stringify(appDrafts[id] || {}),
      });
      setNotice("Career application status updated.");
      await loadApplications();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRowId("");
    }
  }

  async function handleSaveInquiry(id) {
    clearFeedback();
    setSavingRowId(id);
    try {
      await adminFetch(`/cms/inquiries/${id}`, {
        method: "PATCH",
        body: JSON.stringify(inqDrafts[id] || {}),
      });
      setNotice("Contact inquiry status updated.");
      await loadInquiries();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRowId("");
    }
  }

  function updateSiteListItem(listKey, index, field, value) {
    setSite((prev) => {
      const copy = [...(prev[listKey] || [])];
      copy[index] = { ...copy[index], [field]: value };
      return { ...prev, [listKey]: copy };
    });
  }

  function removeSiteListItem(listKey, index) {
    setSite((prev) => ({
      ...prev,
      [listKey]: (prev[listKey] || []).filter((_, i) => i !== index),
    }));
  }

  function addSiteListItem(listKey, emptyRow) {
    setSite((prev) => ({
      ...prev,
      [listKey]: [...(prev[listKey] || []), emptyRow],
    }));
  }

  const currentBanner = site?.pageBanners?.[bannerKey] || {
    title: "",
    subtitle: "",
    bannerImageUrl: "",
    videoUrl: "",
  };

  return (
    <AdminShell
      title="Dynamic Website CMS"
      subtitle="Manage all 10 public pages, services & pricing, blog articles, careers, partners, testimonials, banners, and enquiries."
    >
      {/* Top Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { id: "content", label: "Content & Media", icon: FileText },
          { id: "site", label: "Site, Hero & Page Banners", icon: Globe },
          { id: "applications", label: "Job Applications", icon: Briefcase },
          { id: "inquiries", label: "Contact Inquiries", icon: Mail },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                clearFeedback();
                setActiveTab(tab.id);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-[#0B3C5D] text-white shadow-sm"
                  : "border border-[#D7E3EE] bg-white text-[#3F5365] hover:bg-[#F7FAFC]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* TAB 1: CONTENT & MEDIA CRUD */}
      {activeTab === "content" ? (
        <div className="space-y-6">
          {/* Create / Edit Form */}
          <form
            onSubmit={handleContentSubmit}
            className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#0F273B]">
                  {editingItem ? `Edit Item: ${editingItem.title}` : "Add New Website Content"}
                </h2>
                <p className="text-xs text-[#5E7081]">
                  Published entries appear immediately on the live MicroSave website.
                </p>
              </div>
              {editingItem ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setForm(emptyContentForm(typeFilter === "all" ? "service" : typeFilter));
                  }}
                  className="rounded-xl border border-[#D7E3EE] px-3 py-1.5 text-xs font-semibold text-[#5E7081] hover:bg-[#F7FAFC]"
                >
                  Cancel Edit
                </button>
              ) : null}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-xs font-semibold text-[#3F5365]">Content Section</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  disabled={Boolean(editingItem)}
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm text-[#0F273B] disabled:bg-slate-50"
                >
                  {CONTENT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3F5365]">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      title: e.target.value,
                      slug: editingItem ? form.slug : slugify(e.target.value),
                    })
                  }
                  placeholder="Headline or item title"
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3F5365]">
                  URL Slug {editingItem ? "(locked)" : "*"}
                </label>
                <input
                  required={!editingItem}
                  disabled={Boolean(editingItem)}
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="auto-generated-slug"
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3F5365]">Category / Tag</label>
                <input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="e.g. Habits, UPI, Core Plan"
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-xs font-semibold text-[#3F5365]">Image / Logo URL</label>
                <input
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://... or /icon.svg"
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3F5365]">Video URL (YouTube/MP4)</label>
                <input
                  value={form.videoUrl}
                  onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                  placeholder="https://youtube.com/watch?v=..."
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3F5365]">Version</label>
                <input
                  value={form.version}
                  onChange={(e) => setForm({ ...form, version: e.target.value })}
                  placeholder="1.0"
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3F5365]">Display Order</label>
                <input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value || 0) })}
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-[#3F5365]">Short Summary</label>
                <input
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Brief 1-line summary shown in cards and previews"
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#0F273B]">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                    className="h-4 w-4 rounded border-[#D7E3EE] text-[#1B7F79]"
                  />
                  Publish Live Immediately
                </label>
              </div>
            </div>

            {/* Type-specific Structured Fields */}
            {form.type === "service" ? (
              <div className="mt-3 grid gap-3 rounded-xl bg-[#F7FAFC] p-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Price Label</label>
                  <input
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="e.g. ₹0 or Free Forever"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Billing / Pricing Note</label>
                  <input
                    value={form.billingNote}
                    onChange={(e) => setForm({ ...form, billingNote: e.target.value })}
                    placeholder="No hidden fees"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Badge</label>
                  <input
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                    placeholder="Most Popular"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">
                    Feature Bullets (1 per line)
                  </label>
                  <textarea
                    rows={2}
                    value={form.featuresText}
                    onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
                    placeholder={"UPI Intent\nStreak tracking"}
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            ) : null}

            {form.type === "blog" ? (
              <div className="mt-3 grid gap-3 rounded-xl bg-[#F7FAFC] p-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Author Name</label>
                  <input
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    placeholder="MicroSave Editorial"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Read Time</label>
                  <input
                    value={form.readTime}
                    onChange={(e) => setForm({ ...form, readTime: e.target.value })}
                    placeholder="4 min read"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#0F273B]">
                    <input
                      type="checkbox"
                      checked={form.isAnnouncement}
                      onChange={(e) => setForm({ ...form, isAnnouncement: e.target.checked })}
                      className="h-4 w-4 rounded"
                    />
                    Mark as Company Announcement
                  </label>
                </div>
              </div>
            ) : null}

            {form.type === "career" ? (
              <div className="mt-3 grid gap-3 rounded-xl bg-[#F7FAFC] p-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Department</label>
                  <input
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    placeholder="Engineering"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Location</label>
                  <input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Bengaluru / Remote"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Employment Type</label>
                  <input
                    value={form.employmentType}
                    onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
                    placeholder="Full-time / Internship"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Compensation / Stipend</label>
                  <input
                    value={form.stipendOrCtc}
                    onChange={(e) => setForm({ ...form, stipendOrCtc: e.target.value })}
                    placeholder="₹25,000/mo or Competitive"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Skills (comma-separated)</label>
                  <input
                    value={form.skillsText}
                    onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                    placeholder="React, Node.js, MongoDB"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            ) : null}

            {form.type === "partner" ? (
              <div className="mt-3 grid gap-3 rounded-xl bg-[#F7FAFC] p-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Partner Type</label>
                  <input
                    value={form.partnerType}
                    onChange={(e) => setForm({ ...form, partnerType: e.target.value })}
                    placeholder="Client / Banking Alliance / Fintech"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Website URL</label>
                  <input
                    value={form.websiteUrl}
                    onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                    placeholder="https://partner.example"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Collaboration Highlight</label>
                  <input
                    value={form.highlight}
                    onChange={(e) => setForm({ ...form, highlight: e.target.value })}
                    placeholder="Instant UPI Intent Settlement"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            ) : null}

            {form.type === "testimonial" ? (
              <div className="mt-3 grid gap-3 rounded-xl bg-[#F7FAFC] p-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Customer Name</label>
                  <input
                    value={form.authorName}
                    onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                    placeholder="Ananya Verma"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Role / Profession</label>
                  <input
                    value={form.authorRole}
                    onChange={(e) => setForm({ ...form, authorRole: e.target.value })}
                    placeholder="Product Designer"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">City</label>
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Pune"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Rating (1-5)</label>
                  <select
                    value={form.rating}
                    onChange={(e) => setForm({ ...form, rating: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  >
                    {["5", "4", "3", "2", "1"].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Savings Milestone</label>
                  <input
                    value={form.savedAmount}
                    onChange={(e) => setForm({ ...form, savedAmount: e.target.value })}
                    placeholder="₹18,500 saved"
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            ) : null}

            <div className="mt-3">
              <label className="text-xs font-semibold text-[#3F5365]">Full Content / Description *</label>
              <textarea
                required
                rows={4}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                placeholder="Write the full article, service description, job responsibilities, customer story, FAQ answer, or legal terms..."
                className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
              />
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={savingContent}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B3C5D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#092E47] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {savingContent
                  ? "Saving..."
                  : editingItem
                    ? "Save & Publish Update"
                    : "Create Content Item"}
              </button>
            </div>
          </form>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                typeFilter === "all"
                  ? "bg-[#1B7F79] text-white"
                  : "border border-[#D7E3EE] bg-white text-[#5E7081]"
              }`}
            >
              All Sections
            </button>
            {CONTENT_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTypeFilter(t.value)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  typeFilter === t.value
                    ? "bg-[#1B7F79] text-white"
                    : "border border-[#D7E3EE] bg-white text-[#5E7081]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Content List */}
          <div className="space-y-3">
            {loadingContent ? (
              <div className="rounded-2xl border border-[#D7E3EE] bg-white p-6 text-sm text-[#5E7081]">
                Loading CMS entries...
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D7E3EE] bg-white p-6 text-sm text-[#5E7081]">
                No content entries found for this section yet.
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm sm:flex-row sm:items-start"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#0B3C5D]">
                        {item.type}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.isPublished
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {item.isPublished ? "Published" : "Draft"}
                      </span>
                      {item.category ? (
                        <span className="rounded-full bg-[#F7FAFC] px-2.5 py-0.5 text-[11px] text-[#5E7081]">
                          {item.category}
                        </span>
                      ) : null}
                      <span className="text-[11px] text-[#5E7081]">
                        /{item.slug} • v{item.version || "1.0"} • order {item.sortOrder ?? 0}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-[#0F273B]">{item.title}</h3>
                    {item.summary ? (
                      <p className="mt-1 text-xs font-medium text-[#1B7F79]">{item.summary}</p>
                    ) : null}
                    <p className="mt-1 line-clamp-2 text-sm text-[#5E7081]">{item.body}</p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setForm(itemToForm(item));
                        if (typeof window !== "undefined") {
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#D7E3EE] px-3 py-1.5 text-xs font-semibold text-[#0B3C5D] hover:bg-[#F7FAFC]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(item)}
                      className="rounded-xl border border-[#D7E3EE] px-3 py-1.5 text-xs font-semibold text-[#3F5365] hover:bg-[#F7FAFC]"
                    >
                      {item.isPublished ? "Unpublish" : "Publish"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteContent(item)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 2: SITE SETTINGS, HERO, USPs, TEAM & BANNERS */}
      {activeTab === "site" ? (
        loadingSite || !site ? (
          <div className="rounded-2xl border border-[#D7E3EE] bg-white p-6 text-sm text-[#5E7081]">
            Loading website configuration...
          </div>
        ) : (
          <form onSubmit={handleSaveSite} className="space-y-6">
            {/* Brand & Story */}
            <section className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-[#0F273B]">Brand Identity, Vision & Mission</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Company Name</label>
                  <input
                    value={site.companyName || ""}
                    onChange={(e) => setSite({ ...site, companyName: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Tagline</label>
                  <input
                    value={site.tagline || ""}
                    onChange={(e) => setSite({ ...site, tagline: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Vision Statement</label>
                  <textarea
                    rows={3}
                    value={site.vision || ""}
                    onChange={(e) => setSite({ ...site, vision: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Mission Statement</label>
                  <textarea
                    rows={3}
                    value={site.mission || ""}
                    onChange={(e) => setSite({ ...site, mission: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="mt-3">
                <label className="text-xs font-semibold text-[#3F5365]">Company Background (About Page)</label>
                <textarea
                  rows={3}
                  value={site.background || ""}
                  onChange={(e) => setSite({ ...site, background: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                />
              </div>
            </section>

            {/* Home Hero & Media */}
            <section className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-[#0F273B]">Home Page Hero & Promo Media</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Hero Badge</label>
                  <input
                    value={site.homeHero?.badge || ""}
                    onChange={(e) =>
                      setSite({ ...site, homeHero: { ...site.homeHero, badge: e.target.value } })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Primary CTA Button Text</label>
                  <input
                    value={site.homeHero?.ctaText || ""}
                    onChange={(e) =>
                      setSite({ ...site, homeHero: { ...site.homeHero, ctaText: e.target.value } })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#3F5365]">Hero Headline</label>
                  <input
                    value={site.homeHero?.headline || ""}
                    onChange={(e) =>
                      setSite({ ...site, homeHero: { ...site.homeHero, headline: e.target.value } })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#3F5365]">Hero Subheadline</label>
                  <textarea
                    rows={2}
                    value={site.homeHero?.subheadline || ""}
                    onChange={(e) =>
                      setSite({
                        ...site,
                        homeHero: { ...site.homeHero, subheadline: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Hero Banner Image URL</label>
                  <input
                    value={site.homeHero?.bannerImageUrl || ""}
                    onChange={(e) =>
                      setSite({
                        ...site,
                        homeHero: { ...site.homeHero, bannerImageUrl: e.target.value },
                      })
                    }
                    placeholder="https://..."
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">
                    Product Explainer Video URL (YouTube/MP4)
                  </label>
                  <input
                    value={site.homeHero?.promoVideoUrl || ""}
                    onChange={(e) =>
                      setSite({
                        ...site,
                        homeHero: { ...site.homeHero, promoVideoUrl: e.target.value },
                      })
                    }
                    placeholder="https://youtube.com/watch?v=..."
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Page Banners */}
            <section className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#0F273B]">Per-Page Headings & Banners</h2>
                <select
                  value={bannerKey}
                  onChange={(e) => setBannerKey(e.target.value)}
                  className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm font-medium text-[#0F273B]"
                >
                  {PAGE_BANNER_KEYS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Page Title</label>
                  <input
                    value={currentBanner.title || ""}
                    onChange={(e) =>
                      setSite({
                        ...site,
                        pageBanners: {
                          ...(site.pageBanners || {}),
                          [bannerKey]: { ...currentBanner, title: e.target.value },
                        },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Banner Image URL</label>
                  <input
                    value={currentBanner.bannerImageUrl || ""}
                    onChange={(e) =>
                      setSite({
                        ...site,
                        pageBanners: {
                          ...(site.pageBanners || {}),
                          [bannerKey]: { ...currentBanner, bannerImageUrl: e.target.value },
                        },
                      })
                    }
                    placeholder="https://..."
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#3F5365]">Page Subtitle</label>
                  <input
                    value={currentBanner.subtitle || ""}
                    onChange={(e) =>
                      setSite({
                        ...site,
                        pageBanners: {
                          ...(site.pageBanners || {}),
                          [bannerKey]: { ...currentBanner, subtitle: e.target.value },
                        },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Contact Info */}
            <section className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-[#0F273B]">Contact Details & Support Hours</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Support Email</label>
                  <input
                    type="email"
                    value={site.contact?.email || ""}
                    onChange={(e) =>
                      setSite({ ...site, contact: { ...site.contact, email: e.target.value } })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Phone Number</label>
                  <input
                    value={site.contact?.phone || ""}
                    onChange={(e) =>
                      setSite({ ...site, contact: { ...site.contact, phone: e.target.value } })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Support Hours</label>
                  <input
                    value={site.contact?.supportHours || ""}
                    onChange={(e) =>
                      setSite({
                        ...site,
                        contact: { ...site.contact, supportHours: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#3F5365]">Business Address</label>
                  <input
                    value={site.contact?.address || ""}
                    onChange={(e) =>
                      setSite({ ...site, contact: { ...site.contact, address: e.target.value } })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#3F5365]">Map Link URL</label>
                  <input
                    value={site.contact?.mapUrl || ""}
                    onChange={(e) =>
                      setSite({ ...site, contact: { ...site.contact, mapUrl: e.target.value } })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </section>

            {/* USPs, Achievements, Journey & Team Builders */}
            <section className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#0F273B]">Home Page USPs</h2>
                <button
                  type="button"
                  onClick={() => addSiteListItem("usps", { title: "", description: "" })}
                  className="rounded-xl border border-[#D7E3EE] px-3 py-1 text-xs font-semibold text-[#0B3C5D]"
                >
                  + Add USP
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {(site.usps || []).map((u, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                    <input
                      value={u.title}
                      onChange={(e) => updateSiteListItem("usps", idx, "title", e.target.value)}
                      placeholder="USP Title"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <input
                      value={u.description}
                      onChange={(e) =>
                        updateSiteListItem("usps", idx, "description", e.target.value)
                      }
                      placeholder="USP Description"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeSiteListItem("usps", idx)}
                      className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#0F273B]">About Page Achievements & Journey</h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => addSiteListItem("achievements", { label: "", value: "" })}
                    className="rounded-xl border border-[#D7E3EE] px-3 py-1 text-xs font-semibold text-[#0B3C5D]"
                  >
                    + Add Metric
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addSiteListItem("journey", { year: "", title: "", description: "" })
                    }
                    className="rounded-xl border border-[#D7E3EE] px-3 py-1 text-xs font-semibold text-[#0B3C5D]"
                  >
                    + Add Milestone
                  </button>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {(site.achievements || []).map((a, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                    <input
                      value={a.value}
                      onChange={(e) =>
                        updateSiteListItem("achievements", idx, "value", e.target.value)
                      }
                      placeholder="Metric Value (e.g. 50,000+)"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <input
                      value={a.label}
                      onChange={(e) =>
                        updateSiteListItem("achievements", idx, "label", e.target.value)
                      }
                      placeholder="Metric Label"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeSiteListItem("achievements", idx)}
                      className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-2">
                {(site.journey || []).map((j, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-[120px_1fr_2fr_auto]">
                    <input
                      value={j.year}
                      onChange={(e) => updateSiteListItem("journey", idx, "year", e.target.value)}
                      placeholder="Year"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <input
                      value={j.title}
                      onChange={(e) => updateSiteListItem("journey", idx, "title", e.target.value)}
                      placeholder="Milestone Title"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <input
                      value={j.description}
                      onChange={(e) =>
                        updateSiteListItem("journey", idx, "description", e.target.value)
                      }
                      placeholder="Description"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeSiteListItem("journey", idx)}
                      className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#0F273B]">Leadership & Team Members</h2>
                <button
                  type="button"
                  onClick={() =>
                    addSiteListItem("team", { name: "", role: "", bio: "", imageUrl: "" })
                  }
                  className="rounded-xl border border-[#D7E3EE] px-3 py-1 text-xs font-semibold text-[#0B3C5D]"
                >
                  + Add Team Member
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {(site.team || []).map((m, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.5fr_1fr_auto]">
                    <input
                      value={m.name}
                      onChange={(e) => updateSiteListItem("team", idx, "name", e.target.value)}
                      placeholder="Name"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <input
                      value={m.role}
                      onChange={(e) => updateSiteListItem("team", idx, "role", e.target.value)}
                      placeholder="Role"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <input
                      value={m.bio || ""}
                      onChange={(e) => updateSiteListItem("team", idx, "bio", e.target.value)}
                      placeholder="Short Bio"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <input
                      value={m.imageUrl || ""}
                      onChange={(e) => updateSiteListItem("team", idx, "imageUrl", e.target.value)}
                      placeholder="Photo URL (optional)"
                      className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeSiteListItem("team", idx)}
                      className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSite}
                className="rounded-xl bg-[#0B3C5D] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#092E47] disabled:opacity-60"
              >
                {savingSite ? "Publishing Site Settings..." : "Save & Publish Site Configuration"}
              </button>
            </div>
          </form>
        )
      ) : null}

      {/* TAB 3: JOB APPLICATIONS */}
      {activeTab === "applications" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAppStatusFilter("")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                appStatusFilter === ""
                  ? "bg-[#1B7F79] text-white"
                  : "border border-[#D7E3EE] bg-white text-[#5E7081]"
              }`}
            >
              All
            </button>
            {APPLICATION_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setAppStatusFilter(s)}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                  appStatusFilter === s
                    ? "bg-[#1B7F79] text-white"
                    : "border border-[#D7E3EE] bg-white text-[#5E7081]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {applications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D7E3EE] bg-white p-6 text-sm text-[#5E7081]">
              No career applications submitted yet.
            </div>
          ) : (
            applications.map((app) => {
              const draft = appDrafts[app.id] || { status: app.status, adminNote: "" };
              return (
                <div
                  key={app.id}
                  className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-xs font-semibold text-[#0B3C5D]">
                        {app.roleTitle}
                      </span>
                      <h3 className="mt-2 text-base font-bold text-[#0F273B]">
                        {app.applicantName}
                      </h3>
                      <p className="text-xs text-[#5E7081]">
                        {app.email} • {app.phone} • Applied {formatShortDate(app.createdAt)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-[#1B7F79]">
                        {app.resumeUrl ? (
                          <a href={app.resumeUrl} target="_blank" rel="noreferrer" className="underline">
                            Resume Link
                          </a>
                        ) : null}
                        {app.portfolioUrl ? (
                          <a href={app.portfolioUrl} target="_blank" rel="noreferrer" className="underline">
                            Portfolio / LinkedIn
                          </a>
                        ) : null}
                      </div>
                      {app.coverLetter ? (
                        <p className="mt-2 text-sm text-[#3F5365]">{app.coverLetter}</p>
                      ) : null}
                    </div>

                    <div className="flex w-full flex-col gap-2 sm:w-64">
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setAppDrafts({
                            ...appDrafts,
                            [app.id]: { ...draft, status: e.target.value },
                          })
                        }
                        className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                      >
                        {APPLICATION_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <input
                        value={draft.adminNote}
                        onChange={(e) =>
                          setAppDrafts({
                            ...appDrafts,
                            [app.id]: { ...draft, adminNote: e.target.value },
                          })
                        }
                        placeholder="Reviewer note..."
                        className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        disabled={savingRowId === app.id}
                        onClick={() => handleSaveApplication(app.id)}
                        className="rounded-xl bg-[#0B3C5D] px-3 py-2 text-xs font-semibold text-white"
                      >
                        {savingRowId === app.id ? "Saving..." : "Update Application"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {/* TAB 4: CONTACT INQUIRIES */}
      {activeTab === "inquiries" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInqStatusFilter("")}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                inqStatusFilter === ""
                  ? "bg-[#1B7F79] text-white"
                  : "border border-[#D7E3EE] bg-white text-[#5E7081]"
              }`}
            >
              All
            </button>
            {INQUIRY_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setInqStatusFilter(s)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  inqStatusFilter === s
                    ? "bg-[#1B7F79] text-white"
                    : "border border-[#D7E3EE] bg-white text-[#5E7081]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {inquiries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D7E3EE] bg-white p-6 text-sm text-[#5E7081]">
              No contact inquiries received yet.
            </div>
          ) : (
            inquiries.map((inq) => {
              const draft = inqDrafts[inq.id] || { status: inq.status, adminNote: "" };
              return (
                <div
                  key={inq.id}
                  className="rounded-2xl border border-[#D7E3EE] bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-[#0F273B]">{inq.subject}</h3>
                      <p className="mt-1 text-xs text-[#5E7081]">
                        {inq.name} • {inq.email}
                        {inq.phone ? ` • ${inq.phone}` : ""} • {formatShortDate(inq.createdAt)}
                      </p>
                      <p className="mt-2 whitespace-pre-line text-sm text-[#3F5365]">{inq.message}</p>
                    </div>

                    <div className="flex w-full flex-col gap-2 sm:w-64">
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setInqDrafts({
                            ...inqDrafts,
                            [inq.id]: { ...draft, status: e.target.value },
                          })
                        }
                        className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                      >
                        {INQUIRY_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <input
                        value={draft.adminNote}
                        onChange={(e) =>
                          setInqDrafts({
                            ...inqDrafts,
                            [inq.id]: { ...draft, adminNote: e.target.value },
                          })
                        }
                        placeholder="Follow-up note..."
                        className="rounded-xl border border-[#D7E3EE] px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        disabled={savingRowId === inq.id}
                        onClick={() => handleSaveInquiry(inq.id)}
                        className="rounded-xl bg-[#0B3C5D] px-3 py-2 text-xs font-semibold text-white"
                      >
                        {savingRowId === inq.id ? "Saving..." : "Update Inquiry"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : null}
    </AdminShell>
  );
}
