import Link from "next/link";
import { ShieldCheck, Lock, FileCheck2 } from "lucide-react";

export default function TrustPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-10 text-[#1F2933]">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#0B3C5D]">
          Safety, Transparency & Compliance
        </h1>
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center px-2 text-sm font-semibold text-[#1B7F79] hover:underline"
        >
          ← Home
        </Link>
      </div>

      <div className="mt-6 space-y-4">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-[#0B3C5D]">
            <ShieldCheck className="h-5 w-5 text-[#1B7F79]" />
            <h2 className="text-base font-bold">Regulated-First Money Model</h2>
          </div>
          <p className="mt-2 text-sm text-[#5F6C7B]">
            MicroSave does not hold customer funds directly in the MVP. Real-money
            collections and investments (Phase 2–3) flow strictly through
            regulated payment gateways and SEBI-regulated product partners.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-[#0B3C5D]">
            <Lock className="h-5 w-5 text-[#1B7F79]" />
            <h2 className="text-base font-bold">Privacy & DPDP Act 2023</h2>
          </div>
          <p className="mt-2 text-sm text-[#5F6C7B]">
            We collect only the minimum data needed, store explicit consent
            timestamps, never sell personal data, and allow you to withdraw
            consents or download your transaction statement anytime in Settings.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-[#0B3C5D]">
            <FileCheck2 className="h-5 w-5 text-[#E3A008]" />
            <h2 className="text-base font-bold">Ethical Habit Guardrails</h2>
          </div>
          <p className="mt-2 text-sm text-[#5F6C7B]">
            No lock-ins, no hidden charges, no guilt-based messaging, and no
            penalties for missing a day. You can pause goals or cancel round-ups
            anytime.
          </p>
        </section>
      </div>
    </main>
  );
}
