import "./globals.css";
import PwaSupport from "@/components/PwaSupport";
import SentryInit from "@/components/SentryInit";

export const metadata = {
  title: "MicroSave — Save small, build the habit",
  description: "Micro savings app with behavioural milestones",
  applicationName: "MicroSave",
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
        <SentryInit />
        {children}
        <PwaSupport />
      </body>
    </html>
  );
}
