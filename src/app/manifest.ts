import type { MetadataRoute } from "next";

/**
 * Web app manifest (Phase 9), served at /manifest.webmanifest.
 * It tells the phone how to install RationStock like an app: its name,
 * icons, colours, and that it opens full-screen without the browser bar.
 * start_url "/" → proxy.ts sends each person to their own home page.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "RationStock",
    short_name: "RationStock",
    description:
      "Check whether your Kerala ration shop is open and which stock has arrived for your card type.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fff8e7",
    theme_color: "#d50032",
    lang: "en-IN",
    categories: ["utilities", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
