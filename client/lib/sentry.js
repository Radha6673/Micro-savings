import * as Sentry from "@sentry/browser";

let initialized = false;

export function isClientSentryEnabled() {
  return Boolean((process.env.NEXT_PUBLIC_SENTRY_DSN || "").trim());
}

export function initClientSentry() {
  if (typeof window === "undefined" || initialized) return false;
  const dsn = (process.env.NEXT_PUBLIC_SENTRY_DSN || "").trim();
  if (!dsn) return false;

  try {
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || "production",
      tracesSampleRate: Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE || 0.1),
    });
    initialized = true;
    return true;
  } catch {
    return false;
  }
}

export function captureClientError(err, context = {}) {
  if (typeof window === "undefined") return;
  if (!initialized) {
    initClientSentry();
  }
  if (!initialized || !err) return;

  try {
    Sentry.withScope((scope) => {
      for (const [k, v] of Object.entries(context || {})) {
        scope.setExtra(k, v);
      }
      Sentry.captureException(err instanceof Error ? err : new Error(String(err)));
    });
  } catch {
    // Never throw inside error reporting
  }
}
