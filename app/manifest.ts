import type { MetadataRoute } from "next";

// Makes the site installable ("Add to Home Screen"). iPhone only delivers web
// push notifications to an installed web app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AlimaCare",
    short_name: "AlimaCare",
    description: "Hospital patient flow and queue alerts",
    start_url: "/patient",
    scope: "/",
    display: "standalone",
    background_color: "#f3f7fc",
    theme_color: "#2563eb",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
