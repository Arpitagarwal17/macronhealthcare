import type { MetadataRoute } from "next";
import { absoluteUrl, PUBLIC_SEO } from "@/data/seo";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  if (!PUBLIC_SEO) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    // Public paths are allowed by default. A leading blanket Allow can
    // override the exclusions in crawlers that stop at the first match.
    rules: { userAgent: "*", disallow: ["/admin", "/api/", "/basket"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
