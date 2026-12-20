import { productSlug } from "@/data/productUrls";
import { absoluteUrl, SITE_LAST_UPDATED } from "@/data/seo";
import { content } from "@/lib/content";

export const dynamic = "force-dynamic";

const {pages}: {pages: Record<string, {path:string}>}=require("../../lib/search.cjs");

// The public composition labels and product image descriptions changed together.
const catalogueChange = new Date("2026-12-20T08:31:00.000Z");
function lastChange(updated?:string, baseline=SITE_LAST_UPDATED) {
  const date = Math.max(baseline.getTime(), SITE_LAST_UPDATED.getTime());
  return updated && Date.parse(updated)>date ? updated : new Date(date).toISOString();
}

function location(path: string) {
  return absoluteUrl(path).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function entry(path: string, updated?: string, images: string[] = []) {
  // Sitemap protocol fields must precede extensions such as image:image.
  const lines = ["  <url>", `    <loc>${location(path)}</loc>`];
  if (updated) {
    const changed = Date.parse(updated);
    if (Number.isFinite(changed)) {
      lines.push(`    <lastmod>${new Date(changed).toISOString()}</lastmod>`);
    }
  }
  for (const image of new Set(images.filter(Boolean))) {
    lines.push(`    <image:image><image:loc>${location(image)}</image:loc></image:image>`);
  }
  lines.push("  </url>");
  return lines.join("\n");
}

export async function GET() {
  // Use the same published, visibility-filtered records as the product pages.
  // Only report a new date for a known content or metadata change.
  const { products, site } = await content();
  const changes:Record<string,{updated?:string}> = site.search.pages;
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...Object.entries(pages).map(([key,{path}]) => entry(path,lastChange(changes[key]?.updated))),
    ...products.map(product => entry(
      "/product-portfolio/" + productSlug(product.slug),
      lastChange(product.updated,catalogueChange),
      [...(product.productImages ?? []).map(photo => photo.src), product.visualAidImage],
    )),
    "</urlset>",
    "",
  ].join("\n");
  return new Response(xml, { headers: {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=0, must-revalidate",
  } });
}
