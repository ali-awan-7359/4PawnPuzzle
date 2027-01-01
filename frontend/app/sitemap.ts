import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://4pawnpuzzle.vercel.app/" },
    { url: "https://4pawnpuzzle.vercel.app/solution" },
  ];
}
