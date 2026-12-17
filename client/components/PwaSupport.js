"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

const DISMISS_KEY = "microsave_pwa_prompt_dismissed";

export default function PwaSupport() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosTip, setShowIosTip] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/firebase-messaging-sw.js")
        .catch(() => {
          // Non-blocking in unsupported/private browsers
        });
    }

    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator.standalone === true;
    if (isStandalone) return undefined;

    const alreadyDismissed = window.sessionStorage.getItem(DISMISS_KEY) === "1";
    setDismissed(alreadyDismissed);

    const ua = window.navigator.userAgent || "";
    const isIos = /iphone|ipad|ipod/i.test(ua) && !window.MSStream;
    const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    if (isIos && isSafari && !alreadyDismissed) {
      setShowIosTip(true);
    }

    function onBeforeInstallPrompt(e) {
      e.preventDefault();
      setDeferredPrompt(e);
      if (!alreadyDismissed) {
        setDismissed(false);
      }
    }

    function onAppInstalled() {
      setDeferredPrompt(null);
      setShowIosTip(false);
      setDismissed(true);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  function handleDismiss() {
    setDismissed(true);
    setShowIosTip(false);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        setDeferredPrompt(null);
        setDismissed(true);
      }
    } catch {
      // Ignore user cancel
    }
  }

  if (dismissed || (!deferredPrompt && !showIosTip)) {
    return null;
  }

  return (
    <div className="fixed right-4 bottom-20 z-40 max-w-xs rounded-2xl border border-[#0B3C5D]/15 bg-white p-3.5 shadow-lg md:bottom-5">
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B3C5D] text-sm font-extrabold text-white">
          ₹
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-[#0B3C5D]">
            Install MicroSave App
          </p>
          {deferredPrompt ? (
            <p className="mt-0.5 text-[11px] text-[#5F6C7B]">
              Add to your home screen for 1-tap ₹10 daily saves.
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] text-[#5F6C7B]">
              Tap <Share className="inline h-3 w-3" /> Share →{" "}
              <strong>Add to Home Screen</strong> to install.
            </p>
          )}
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#1B7F79] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-95"
            >
              <Download className="h-3 w-3" />
              Install App
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
