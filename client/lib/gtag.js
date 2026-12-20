export const GA_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || ""
).trim();

export function isGaEnabled() {
  return Boolean(GA_MEASUREMENT_ID);
}

export function trackPageView(url) {
  if (typeof window === "undefined" || !GA_MEASUREMENT_ID || !window.gtag) {
    return;
  }
  window.gtag("config", GA_MEASUREMENT_ID, {
    page_path: url,
  });
}

export function trackGaEvent(eventName, params = {}) {
  if (typeof window === "undefined" || !GA_MEASUREMENT_ID || !window.gtag) {
    return;
  }
  try {
    window.gtag("event", eventName, params);
  } catch {
    // Non-blocking analytics
  }
}
