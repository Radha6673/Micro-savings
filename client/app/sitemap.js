const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://micro-savings-iota.vercel.app"
).replace(/\/+$/, "");

export default function sitemap() {
  const lastModified = new Date();

  return [
    {
      url: `${SITE_URL}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/login`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/trust`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/help`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];
}
