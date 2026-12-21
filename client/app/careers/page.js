"use client";

import { useState } from "react";
import { Briefcase, CheckCircle2, MapPin, Send } from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { postCmsForm, usePublicCms } from "@/lib/cms";

export default function CareersPage() {
  const { site, sections } = usePublicCms();
  const banner = site.pageBanners?.careers || {};
  const openings = sections.career || [];

  const [selectedCareerId, setSelectedCareerId] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [applicantName, setApplicantName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [error, setError] = useState("");

  function selectRole(job) {
    setSelectedCareerId(job.id);
    setRoleTitle(job.title);
    const el = document.getElementById("apply-form");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      const res = await postCmsForm("/careers/apply", {
        ...(selectedCareerId ? { careerId: selectedCareerId } : {}),
        roleTitle: roleTitle || openings[0]?.title || "General Application",
        applicantName,
        email,
        phone,
        ...(portfolioUrl.trim() ? { portfolioUrl: portfolioUrl.trim() } : {}),
        ...(resumeUrl.trim() ? { resumeUrl: resumeUrl.trim() } : {}),
        coverLetter,
      });
      setSuccessMsg(res.message);
      setApplicantName("");
      setEmail("");
      setPhone("");
      setPortfolioUrl("");
      setResumeUrl("");
      setCoverLetter("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicShell site={site}>
      <main className="mx-auto max-w-6xl space-y-10 px-5 py-12">
        <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79]/10 px-3 py-1 text-xs font-semibold text-[#1B7F79]">
            <Briefcase className="h-3.5 w-3.5" />
            Careers &amp; Internships
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-[#0B3C5D] sm:text-4xl">
            {banner.title || "Build Calm Fintech for Bharat"}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-[#5F6C7B]">
            {banner.subtitle}
          </p>
          <MediaBlock
            imageUrl={banner.bannerImageUrl}
            videoUrl={banner.videoUrl}
            alt="MicroSave Careers"
            className="mt-5"
          />
        </section>

        <section className="grid gap-8 lg:grid-cols-12">
          {/* Job Openings */}
          <div className="space-y-4 lg:col-span-7">
            <h2 className="text-xl font-bold text-[#0B3C5D]">
              Open Roles &amp; Internships ({openings.length})
            </h2>
            {openings.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-[#5F6C7B]">
                No fixed openings listed right now—submit a general application
                using the form!
              </div>
            ) : (
              openings.map((job) => (
                <div
                  key={job.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-[11px] font-bold text-[#0B3C5D]">
                        {job.meta?.employmentType || job.category || "Full-time"}
                      </span>
                      <h3 className="mt-2 text-lg font-bold text-[#0B3C5D]">
                        {job.title}
                      </h3>
                      <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#5F6C7B]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#1B7F79]" />
                          {job.meta?.location || "Remote (India)"}
                        </span>
                        {job.meta?.compensation && (
                          <span className="font-semibold text-[#1B7F79]">
                            {job.meta.compensation}
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectRole(job)}
                      className="rounded-full bg-[#1B7F79] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                    >
                      Apply Now
                    </button>
                  </div>
                  <p className="mt-3 text-sm text-[#5F6C7B]">{job.summary}</p>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#5F6C7B]">
                    {job.body}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Application Form */}
          <div id="apply-form" className="lg:col-span-5">
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <h2 className="text-lg font-bold text-[#0B3C5D]">
                Online Job / Internship Application
              </h2>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}
              {successMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-[#1B7F79]/30 bg-[#1B7F79]/10 px-3.5 py-2.5 text-xs font-semibold text-[#0B3C5D]">
                  <CheckCircle2 className="h-4 w-4 text-[#1B7F79]" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#5F6C7B]">
                  Role Applying For
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Full-Stack Engineer or Product Intern"
                  value={roleTitle}
                  onChange={(e) => {
                    setRoleTitle(e.target.value);
                    setSelectedCareerId("");
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5F6C7B]">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#5F6C7B]">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5F6C7B]">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5F6C7B]">
                  Resume Link (Google Drive / Notion / PDF URL)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={resumeUrl}
                  onChange={(e) => setResumeUrl(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5F6C7B]">
                  Portfolio / LinkedIn / GitHub (optional)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5F6C7B]">
                  Why MicroSave? (Cover Note)
                </label>
                <textarea
                  rows={3}
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1B7F79] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0B3C5D] py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting ? "Submitting..." : "Submit Application"}
              </button>
            </form>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
