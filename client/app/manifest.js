export default function manifest() {
  return {
    name: "MicroSave — Save small, build the habit",
    short_name: "MicroSave",
    description:
      "Micro savings app for India with behavioural milestones, round-ups, and goals.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#EEF4F8",
    theme_color: "#0B3C5D",
    categories: ["finance", "lifestyle"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Quick Save",
        short_name: "Save",
        url: "/save",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Round-Ups",
        short_name: "Round-Ups",
        url: "/save?tab=roundups",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Goals",
        short_name: "Goals",
        url: "/goals",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
