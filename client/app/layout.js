import "./globals.css";
import PwaSupport from "@/components/PwaSupport";
import SentryInit from "@/components/SentryInit";
import GoogleAnalytics from "@/components/GoogleAnalytics";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://micro-savings-iota.vercel.app"
).replace(/\/+$/, "");

const GSC_VERIFICATION = (
  process.env.NEXT_PUBLIC_GSC_VERIFICATION || ""
).trim();

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: "MicroSave — Save small, build the habit",
  description:
    "Micro savings app for India with daily ₹10 quick-saves, automatic round-ups, behavioural streaks, and goal milestones.",
  applicationName: "MicroSave",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "MicroSave",
    title: "MicroSave — Save small, build the habit",
    description:
      "Turn everyday ₹10 saves and spare-change round-ups into lasting saving habits with streaks and milestones.",
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512 }],
  },
  twitter: {
    card: "summary",
    title: "MicroSave — Save small, build the habit",
    description:
      "Turn everyday ₹10 saves and spare-change round-ups into lasting saving habits.",
    images: ["/icons/icon-512.png"],
  },
  ...(GSC_VERIFICATION
    ? {
        verification: {
          google: GSC_VERIFICATION,
        },
      }
    : {}),
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MicroSave",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport = {
  themeColor: "#0B3C5D",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#EEF4F8] text-[#1F2933] antialiased">
        <GoogleAnalytics />
        <SentryInit />
        {children}
        <PwaSupport />
      </body>
    </html>
  );
}
