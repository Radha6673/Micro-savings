"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import PublicShell from "@/components/PublicShell";
import MediaBlock from "@/components/MediaBlock";
import { postCmsForm, usePublicCms } from "@/lib/cms";

export default function ContactPage() {
  const { site } = usePublicCms();
  const banner = site.pageBanners?.contact || {};
  const contact = site.contact || {};

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      const res = await postCmsForm("/contact", {
        name,
        email,
        phone,
        subject,
        message,
      });
      setSuccessMsg(res.message);
      setName("");
      setEmail("");
      setPhone("");
      setSubject("");
      setMessage("");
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
            Contact &amp; Support
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-[#0B3C5D] sm:text-4xl">
            {banner.title || "We’re Here to Help"}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-[#5F6C7B]">
            {banner.subtitle}
          </p>
          <MediaBlock
            imageUrl={banner.bannerImageUrl}
            videoUrl={banner.videoUrl}
            alt="Contact MicroSave"
            className="mt-5"
          />
        </section>

        <section className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <Mail className="h-5 w-5 text-[#1B7F79]" />
              <h2 className="mt-3 text-sm font-bold text-[#0B3C5D]">
                Customer Support Email
              </h2>
              <p className="mt-1 text-sm text-[#5F6C7B]">
                {contact.email || "support@microsave.in"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <Phone className="h-5 w-5 text-[#1B7F79]" />
              <h2 className="mt-3 text-sm font-bold text-[#0B3C5D]">
                Support Helpline
              </h2>
              <p className="mt-1 text-sm text-[#5F6C7B]">
                {contact.phone || "+91 80 4568 2100"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <MapPin className="h-5 w-5 text-[#0B3C5D]" />
              <h2 className="mt-3 text-sm font-bold text-[#0B3C5D]">
                Business Address
              </h2>
              <p className="mt-1 text-sm text-[#5F6C7B]">{contact.address}</p>
              {contact.mapUrl && (
                <a
                  href={contact.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs font-semibold text-[#1B7F79] hover:underline"
                >
                  Open in Google Maps →
                </a>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <Clock className="h-5 w-5 text-[#E3A008]" />
              <h2 className="mt-3 text-sm font-bold text-[#0B3C5D]">
                Support Hours
              </h2>
              <p className="mt-1 text-sm text-[#5F6C7B]">
                {contact.supportHours || "Mon–Sat, 9:00 AM – 7:00 PM IST"}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-7 shadow-xs"
            >
              <h2 className="text-xl font-bold text-[#0B3C5D]">
                Send Us an Enquiry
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#5F6C7B]">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5F6C7B]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#5F6C7B]">
                    Phone <span className="text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5F6C7B]">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Partnership / Support / Media"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5F6C7B]">
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1B7F79] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-[#1B7F79] px-6 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting ? "Sending..." : "Submit Enquiry"}
              </button>
            </form>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
