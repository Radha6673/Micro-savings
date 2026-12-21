"use client";

import { useEffect, useState } from "react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export const FALLBACK_SITE = {
  companyName: "MicroSave",
  tagline: "Save small, build the habit, hit big goals.",
  vision:
    "To make daily saving effortless and joyful for every Indian household, turning ₹10 spare change into lasting financial resilience.",
  mission:
    "Combine behavioural psychology, automated UPI round-ups, and regulated investment partners so anyone can build wealth without budget stress.",
  background:
    "Founded in India with a behaviour-first philosophy, MicroSave removes the intimidation of traditional finance by celebrating small, consistent daily saves.",
  homeHero: {
    badge: "Built for India • Start with just ₹10",
    headline: "Save small, build the habit, hit big goals.",
    subheadline:
      "MicroSave turns everyday ₹10 and ₹20 moments into steady momentum with behavioural streaks, automatic round-ups, and rewarding milestones.",
    ctaText: "Login with Phone + OTP",
    bannerImageUrl: "",
    promoVideoUrl: "",
  },
  usps: [
    {
      title: "Start with just ₹10",
      description:
        "Frictionless one-tap saves make showing up daily easier than skipping.",
    },
    {
      title: "Streak-Freeze Friendly",
      description:
        "Earn streak freezes at 7-day and 30-day milestones—zero guilt if you miss a day.",
    },
    {
      title: "Automatic Spare-Change Round-Ups",
      description:
        "Round up ₹187 spends to ₹190 and sweep ₹3 automatically once threshold hits.",
    },
    {
      title: "Regulated-First Architecture",
      description:
        "SEBI-regulated Gold Mutual Funds as default, DPDP 2023 consent logs, and zero lock-ins.",
    },
  ],
  achievements: [
    { label: "Minimum Quick Save", value: "₹10" },
    { label: "Habit Milestones", value: "15+" },
    { label: "Hidden Lock-in Fees", value: "0%" },
    { label: "Languages Supported", value: "EN & हिंदी" },
  ],
  journey: [
    {
      year: "2025",
      title: "Behavioural Blueprint",
      description:
        "Designed around streaks, goal-gradient nudges, and Indian UPI habits.",
    },
    {
      year: "2026 Q1",
      title: "MVP & Milestone Engine",
      description:
        "Launched Phone+OTP auth, goals, quick-saves, streaks, and bilingual EN/HI experience.",
    },
    {
      year: "2026 Q3",
      title: "Round-Ups, AutoPay & Holdings",
      description:
        "Added automated round-ups, UPI AutoPay mandates, Gold MF buckets, and mobile PWA.",
    },
  ],
  team: [
    {
      name: "Radha Suryavanshi",
      role: "Founder & Product Architect",
      bio: "Leading MicroSave’s behavioural product design, full-stack architecture, and India-first financial inclusion mission.",
      imageUrl: "",
    },
    {
      name: "Aarav Mehta",
      role: "Head of Growth & Habits",
      bio: "Designs gamified streaks, milestone loops, and vernacular nudges that keep daily savers engaged.",
      imageUrl: "",
    },
    {
      name: "Priya Nair",
      role: "Compliance & Partner Ops",
      bio: "Oversees SEBI/AMFI partner integrations, NPCI AutoPay guardrails, and DPDP Act 2023 governance.",
      imageUrl: "",
    },
  ],
  contact: {
    email: "support@microsave.in",
    phone: "+91 80 4568 2100",
    address: "3rd Floor, FinTech Hub, Indiranagar, Bengaluru, Karnataka 560038",
    supportHours: "Mon–Sat, 9:00 AM – 7:00 PM IST",
    mapUrl: "",
  },
  pageBanners: {},
};

export const FALLBACK_SECTIONS = {
  service: [],
  blog: [],
  career: [],
  partner: [],
  testimonial: [],
  faq: [],
  legal: [],
  help: [],
  media: [],
};

export function usePublicCms() {
  const [site, setSite] = useState(FALLBACK_SITE);
  const [sections, setSections] = useState(FALLBACK_SECTIONS);
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/cms/site`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.site) setSite({ ...FALLBACK_SITE, ...data.site });
        if (data.sections) setSections({ ...FALLBACK_SECTIONS, ...data.sections });
        if (Array.isArray(data.items)) setItems(data.items);
      })
      .catch(() => {
        // Fallback content already shown
      })
      .finally(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  return { site, sections, items, loaded };
}

export async function fetchCmsBlogPost(slug) {
  const res = await fetch(`${API_BASE}/cms/blog/${encodeURIComponent(slug)}`, {
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || "Blog article not found");
  }
  return data.post;
}

export async function postCmsForm(path, payload) {
  const res = await fetch(`${API_BASE}/cms${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || "Submission failed");
  }
  return data;
}
