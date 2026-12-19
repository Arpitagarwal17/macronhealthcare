import LiveUpdates from "@/components/LiveUpdates";
import { companyInfo,content } from "@/lib/content";
import { themeScript } from "@/lib/theme";
import { WebsiteSettings } from "@/components/WebsiteSettings";
export const dynamic = "force-dynamic";
import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import "./globals.css";
import Header from "@/components/Header";
import { productSlug } from "@/data/productUrls";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import Footer from "@/components/Footer";
import { CookiePrompt } from "@/components/StoragePreferences";
import "@/components/story/brand.css";

import NativeBackButton from "@/components/NativeBackButton";

import {
  PUBLIC_SEO,
  SITE_URL,
  absoluteUrl,
} from "@/data/seo";

import { search } from "@/lib/pageMetadata";

export async function generateMetadata(): Promise<Metadata> {
  const {site}=await content(),{hero}=site;
  const company=await companyInfo(), siteName=search.siteName(site);
  return {
  metadataBase: new URL(SITE_URL),
  applicationName: siteName,
  referrer: "no-referrer",
  title: {
    default: hero.title,
    template: "%s | "+company.displayName,
  },
  description: hero.description,
  authors: [{ name: company.displayName, url: company.websiteUrl }],
  creator: company.displayName,
  publisher: company.displayName,
  category: "Pharmaceutical company",
  openGraph: {
    url: "/",
    title: hero.title,
    description: hero.description,
    siteName,
    type: "website",
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image" },
  robots: {
    index: PUBLIC_SEO,
    follow: PUBLIC_SEO,
    googleBot: {
      index: PUBLIC_SEO,
      follow: PUBLIC_SEO,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon-48x48.png?v=2", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png?v=2", sizes: "96x96", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=2",
    apple: "/apple-touch-icon.png?v=2",
  },
  manifest: "/site.webmanifest",
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light dark",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  preload("/stories/figtree.woff2", {as:"font", crossOrigin:"anonymous", type:"font/woff2"});
  const {site,version,products}=await content();
  const {brand,documents,visibility:v}=site;
  const company=await companyInfo();
  const searchProducts = v.search ? products
    .filter(p => !p.hidden?.name && p.brandName.trim())
    .map(p => ({ name: p.brandName, form: p.dosageForm, slug: productSlug(p.slug) }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true, sensitivity: "base" })) : [];
  const siteName=search.siteName(site);
  const structuredData = {
  "@type": "Organization",
  "@id": absoluteUrl("/#organization"),
  name: company.displayName,
  alternateName: company.displayName==="Macron Health Care"?"Macron Healthcare":undefined,
  legalName: company.name,
  url: absoluteUrl("/"),
  logo: { "@type": "ImageObject", "@id": absoluteUrl("/#logo"), url: absoluteUrl(brand.logo) },
  image: absoluteUrl(brand.logo),
  description: site.hero.description,
  slogan: v.tagline?company.tagline:undefined,
  foundingDate: v.year?company.servingSince:undefined,
  email: v.contactEmail?company.email:undefined,
  telephone: v.contactPhone?company.contactNumbers[0]:undefined,
  identifier: v.registration?company.registrations[0].value:undefined,
  taxID: v.registration?company.registrations[0].value:undefined,
  areaServed: {
    "@type": "Country",
    name: "India",
  },
  contactPoint: {
    "@type": "ContactPoint",
    telephone: v.contactPhone?company.contactNumbers[0]:undefined,
    email: v.contactEmail?company.email:undefined,
    contactType: "customer service",
    areaServed: {
      "@type": "Country",
      name: "India",
    },
  },
  employee: !v.leadership?undefined:{
    "@type": "Person",
    name: company.director,
    jobTitle: site.about.role,
  },
  address: !v.locations?undefined:company.addresses.map(a=>({"@type":"PostalAddress",streetAddress:a.lines[0],addressLocality:a.city,addressCountry:"IN"})),
};


  const palette={"--mc-blue":brand.blue,"--mc-teal":brand.teal,"--mc-footer":brand.footer} as React.CSSProperties;
  return (
    <html style={palette} lang="en-IN" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                structuredData,
                {
                  "@type": "WebSite",
                  "@id": absoluteUrl("/#website"),
                  url: absoluteUrl("/"),
                  name: siteName,
                  alternateName: siteName!==company.displayName?company.displayName:siteName==="Macron Health Care"?"Macron Healthcare":undefined,
                  description: site.hero.description,
                  about: { "@id": absoluteUrl("/#organization") },
                  inLanguage: "en-IN",
                  publisher: { "@id": absoluteUrl("/#organization") },
                },
              ],
            }).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body id="top">
        <WebsiteSettings value={{brand,documents,company:site.company,catalogue:site.catalogue,visibility:site.visibility}}>
        <a href="#main-content" className="skip-link">Skip to content</a>
        <div className="flex min-h-screen flex-col">
          <Header products={searchProducts} />
          <main id="main-content" tabIndex={-1} className="flex-1">{children}</main>
          <Footer />
          <FloatingWhatsApp />
          <CookiePrompt />
          <NativeBackButton />
        {(process.env.VERCEL_ENV==="production"||process.env.MACRON_CLOUD==="1")&&<LiveUpdates version={version}/>}
        </div>
        </WebsiteSettings>
      </body>
    </html>
  );
}
