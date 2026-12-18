import { content } from "@/lib/content";
import PolicyCopy from "@/components/policies/PolicyCopy";
import { COMPANY_SOCIAL_IMAGE } from "@/data/seo";
import type { Metadata } from "next";
import Link from "next/link";
import PolicyPage, { Email } from "@/components/policies/PolicyPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Macron Health Care uses your information when you visit this website or contact us, and how to make a privacy request.",
  alternates: { canonical: "/privacy-policy" },
  openGraph: {
    siteName: "Macron Health Care", locale: "en_IN", type: "website",
    images: [COMPANY_SOCIAL_IMAGE],
    url: "/privacy-policy", title: "Privacy Policy | Macron Health Care", description: "How Macron Health Care uses your information when you visit this website or contact us, and how to make a privacy request." },
};

export default async function PrivacyPolicy() {
  const copy=(await content()).site.privacy;
  return (
    <PolicyPage
      title={<>Privacy <em>policy</em></>}
      sections={[
        {
          id: "browsing",
          title: "Website visits",
          content: (
            <>
              <p><PolicyCopy text={copy["Website visits"]} /></p>
              <p id="browser-storage"><PolicyCopy text={copy["Browser storage"]} /></p>
            </>
          ),
        },
        {
          id: "enquiries",
          title: "Enquiries",
          content: (
            <p><PolicyCopy text={copy["Enquiries"]} /></p>
          ),
        },
        {
          id: "services",
          title: "External services",
          content: (
            <p><PolicyCopy text={copy["External services"]} /></p>
          ),
        },
        {
          id: "privacy-requests",
          title: "Privacy requests",
          content: (
            <p><PolicyCopy text={copy["Privacy requests"]} /></p>
          ),
        },
      ]}
    />
  );
}