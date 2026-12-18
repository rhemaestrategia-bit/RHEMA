import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rhema",
    short_name: "Rhema",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#4a1a7a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
