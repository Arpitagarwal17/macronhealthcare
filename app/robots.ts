import type { MetadataRoute } from "next";
import { absoluteUrl, PUBLIC_SEO } from "@/data/seo";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  if (!PUBLIC_SEO) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/basket"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
