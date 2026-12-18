import { content } from "@/lib/content";
import PolicyCopy from "@/components/policies/PolicyCopy";
import { COMPANY_SOCIAL_IMAGE } from "@/data/seo";
import type { Metadata } from "next";
import PolicyPage, { Email } from "@/components/policies/PolicyPage";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Terms for using Macron Health Care’s website, product information and downloads.",
  alternates: { canonical: "/terms-and-conditions" },
  openGraph: {
    siteName: "Macron Health Care", locale: "en_IN", type: "website",
    images: [COMPANY_SOCIAL_IMAGE],
    url: "/terms-and-conditions", title: "Terms & Conditions | Macron Health Care", description: "Terms for using Macron Health Care’s website, product information and downloads." },
};

export default async function Terms() {
  const copy=(await content()).site.terms;
  return (
    <PolicyPage
      title={<>Terms &amp; <em>conditions</em></>}
      sections={[
        {
          id: "site-use",
          title: "Website use",
          content: (
            <p><PolicyCopy text={copy["Website use"]} /></p>
          ),
        },
        {
          id: "medical-information",
          title: "Health information",
          content: (
            <p><PolicyCopy text={copy["Health information"]} /></p>
          ),
        },
        {
          id: "product-information",
          title: "Products and prices",
          content: (
            <p><PolicyCopy text={copy["Products and prices"]} /></p>
          ),
        },
        {
          id: "materials",
          title: "Use of materials",
          content: (
            <p id="questions"><PolicyCopy text={copy["Use of materials"]} /></p>
          ),
        },
      ]}
    />
  );
}