import type { MetadataRoute } from "next";

/**
 * Web app manifest. Always served (harmless on its own); the offline
 * service worker is registered only when the `pwa` switch is on.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kanon Light",
    short_name: "Kanon Light",
    description:
      "Rate, review and talk about anime, manga, manhwa and novels with people who share your taste.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0B0A12",
    theme_color: "#0B0A12",
    categories: ["entertainment", "social", "books"],
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/brand/app-icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
