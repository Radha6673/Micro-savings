"use client";

import { useEffect } from "react";
import { captureClientError } from "@/lib/sentry";

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    captureClientError(error, { boundary: "app/global-error.js" });
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#EEF4F8] px-6 text-[#1F2933]">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-extrabold text-[#0B3C5D]">
            Unexpected Application Error
          </h1>
          <p className="mt-2 text-sm text-[#5F6C7B]">
            Please reload the page to continue using MicroSave.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-5 rounded-full bg-[#1B7F79] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Reload App
          </button>
        </div>
      </body>
    </html>
  );
}
