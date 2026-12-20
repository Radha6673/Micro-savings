"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { captureClientError } from "@/lib/sentry";

export default function AppError({ error, reset }) {
  useEffect(() => {
    captureClientError(error, { boundary: "app/error.js" });
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#EEF4F8] px-6 py-12 text-[#1F2933]">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-[#B42318]">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-[#0B3C5D]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-[#5F6C7B]">
          An unexpected error occurred. Your savings data stays completely safe.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B3C5D] hover:bg-slate-50"
          >
            Go Home
          </Link>
        </div>
      </div>
    </main>
  );
}
