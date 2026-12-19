export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.macronhealthcare.com";

// Update this only when site content, product metadata or structured data changes.
// A build or request alone must not make every sitemap entry appear newly updated.
export const SITE_LAST_UPDATED = new Date("2026-12-19T21:00:00.000Z");

// Allow public indexing in the production deployment only.
export const PUBLIC_SEO =
  (process.env.MACRON_PUBLIC_SEO === "1" || process.env.VERCEL_ENV === "production") &&
  process.env.NODE_ENV === "production" &&
  !["development", "preview", "staging"].includes(
    process.env.VERCEL_ENV ?? process.env.DEPLOYMENT_ENV ?? ""
  );

export const HOME_TITLE =
  "Macron Health Care | Pharmaceutical Company in India";

export const HOME_DESCRIPTION =
  "Since 1999, Macron Health Care has been committed to delivering quality medicines across diverse therapeutic areas, with a focus on quality and service.";

export const OG_TITLE = HOME_TITLE;

export const OG_DESCRIPTION = HOME_DESCRIPTION;

export function absoluteUrl(path = "/") {
  return new URL(path, SITE_URL).toString();
}
