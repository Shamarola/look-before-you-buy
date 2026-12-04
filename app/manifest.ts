import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Spot the Sucker",
    short_name: "Spot the Sucker",
    description: "Check any Solana token before you buy.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3eee4",
    theme_color: "#1c1915",
    lang: "en",
  };
}
