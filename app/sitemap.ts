import type { MetadataRoute } from "next";
import { content } from "@/lib/content";
import { productSlug } from "@/data/productUrls";
import { absoluteUrl, SITE_LAST_UPDATED } from "@/data/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const {products,updated}=(await content());
  const pages = ["/", "/about", "/product-portfolio", "/doctor-presentation",
    "/company-info", "/contact", "/privacy-policy", "/terms-and-conditions", "/cookie-policy"];
  // Each visual aid shares its product canonical. List both assets once on that page.
  return [
    ...pages.map(path => ({ url: absoluteUrl(path), lastModified: updated })),
    ...products.map(product => ({
      url: absoluteUrl("/product-portfolio/" + productSlug(product.slug)),
      lastModified: product.updated || updated,
      images: [...(product.productImages ?? []).map(photo => absoluteUrl(photo.src)),
        ...(product.visualAidImage?[absoluteUrl(product.visualAidImage)]:[])],
    })),
  ];
}