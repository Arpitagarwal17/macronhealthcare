import { COMPANY_SOCIAL_IMAGE } from "@/data/seo";
import type { Metadata } from "next";
import CompanyInfoContent from "@/components/CompanyInfoContent";

const DESCRIPTION =
  "Meet the director of Macron Health Care, explore our product range and find contact details for our Jaipur depot and Ahmedabad office.";

export const metadata: Metadata = {
  title: "Company Information",
  description: DESCRIPTION,
  alternates: { canonical: "/company-info" },
  openGraph: {
    siteName: "Macron Health Care", locale: "en_IN", type: "website",
    images: [COMPANY_SOCIAL_IMAGE],
    url: "/company-info",
    title: "Company Information | Macron Health Care",
    description: DESCRIPTION,
  },
};

export default function CompanyInfoPage() {
  return <CompanyInfoContent />;
}