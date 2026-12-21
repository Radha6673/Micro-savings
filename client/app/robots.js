const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://micro-savings-iota.vercel.app"
).replace(/\/+$/, "");

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/about", "/services", "/blog", "/partners", "/reviews", "/careers", "/faqs", "/contact", "/legal", "/login", "/help", "/trust"],
        disallow: [
          "/admin",
          "/dashboard",
          "/save",
          "/goals",
          "/portfolio",
          "/rewards",
          "/settings",
          "/activity",
          "/onboarding",
          "/api",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
