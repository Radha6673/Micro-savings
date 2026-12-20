"use client";

import { useEffect } from "react";
import { initClientSentry } from "@/lib/sentry";

export default function SentryInit() {
  useEffect(() => {
    initClientSentry();
  }, []);

  return null;
}
