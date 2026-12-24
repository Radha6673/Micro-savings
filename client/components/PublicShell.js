"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";

export const PUBLIC_NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/blog", label: "Blog" },
  { href: "/partners", label: "Partners" },
  { href: "/reviews", label: "Reviews" },
  { href: "/careers", label: "Careers" },
  { href: "/faqs", label: "FAQs" },
  { href: "/contact", label: "Contact" },
];

export default function PublicShell({ site, children }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const companyName = site?.companyName || "MicroSave";
  const tagline = site?.tagline || "Made to make saving a habit.";
  const email = site?.contact?.email || "support@microsave.in";
  const phone = site?.contact?.phone || "";
  const address = site?.contact?.address || "";

  return (
    <div className="flex min-h-screen flex-col bg-[#EEF4F8] text-[#1F2933]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B3C5D] text-base font-extrabold text-white shadow-xs">
              ₹
            </span>
            <div>
              <span className="block text-base font-extrabold tracking-tight text-[#0B3C5D]">
                {companyName}
              </span>
              <span className="hidden text-[11px] font-medium text-[#5F6C7B] sm:block">
                Behavioural Micro-Savings
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 text-xs font-semibold text-[#5F6C7B] lg:flex">
            {PUBLIC_NAV_LINKS.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname?.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`inline-flex min-h-[38px] items-center rounded-lg px-2.5 py-2 transition hover:bg-slate-100/70 hover:text-[#0B3C5D] ${
                    active ? "text-[#1B7F79]" : ""
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/dashboard"
              className="hidden min-h-[42px] items-center rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B3C5D] transition hover:bg-slate-100 sm:inline-flex"
            >
              Dashboard
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[42px] items-center gap-1 rounded-full bg-[#1B7F79] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-[#0B3C5D] lg:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-5 py-4 lg:hidden">
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              {PUBLIC_NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 py-2.5 ${
                    pathname === link.href
                      ? "bg-[#1B7F79]/10 text-[#1B7F79]"
                      : "text-[#0B3C5D] hover:bg-slate-50"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/legal"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 py-2.5 text-[#0B3C5D] hover:bg-slate-50"
              >
                Privacy &amp; Terms
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg bg-[#0B3C5D]/5 px-3 py-2.5 text-[#0B3C5D]"
              >
                Open Dashboard
              </Link>
            </div>
          </div>
        )}
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-xs text-[#5F6C7B] sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0B3C5D] text-xs font-bold text-white">
                ₹
              </span>
              <span className="text-sm font-bold text-[#0B3C5D]">
                {companyName}
              </span>
            </div>
            <p className="mt-2.5 leading-relaxed">{tagline}</p>
            {address && <p className="mt-2 text-[11px]">{address}</p>}
          </div>

          <div>
            <p className="font-bold uppercase tracking-wider text-[#0B3C5D]">
              Company
            </p>
            <ul className="mt-2.5 space-y-1.5 font-medium">
              <li>
                <Link href="/about" className="hover:text-[#0B3C5D]">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-[#0B3C5D]">
                  Services &amp; Products
                </Link>
              </li>
              <li>
                <Link href="/partners" className="hover:text-[#0B3C5D]">
                  Clients &amp; Partners
                </Link>
              </li>
              <li>
                <Link href="/careers" className="hover:text-[#0B3C5D]">
                  Careers
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-bold uppercase tracking-wider text-[#0B3C5D]">
              Resources
            </p>
            <ul className="mt-2.5 space-y-1.5 font-medium">
              <li>
                <Link href="/blog" className="hover:text-[#0B3C5D]">
                  Blog &amp; Insights
                </Link>
              </li>
              <li>
                <Link href="/reviews" className="hover:text-[#0B3C5D]">
                  Testimonials &amp; Reviews
                </Link>
              </li>
              <li>
                <Link href="/faqs" className="hover:text-[#0B3C5D]">
                  FAQs
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-[#0B3C5D]">
                  Help &amp; Feedback
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-bold uppercase tracking-wider text-[#0B3C5D]">
              Trust &amp; Support
            </p>
            <ul className="mt-2.5 space-y-1.5 font-medium">
              <li>
                <Link href="/contact" className="hover:text-[#0B3C5D]">
                  Contact Us ({email})
                </Link>
              </li>
              {phone && <li>{phone}</li>}
              <li>
                <Link href="/legal" className="hover:text-[#0B3C5D]">
                  Privacy Policy &amp; Terms
                </Link>
              </li>
              <li>
                <Link href="/trust" className="hover:text-[#0B3C5D]">
                  Safety &amp; Compliance
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="hover:text-[#0B3C5D]">
                  Admin Panel
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
