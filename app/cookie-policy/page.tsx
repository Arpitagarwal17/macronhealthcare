import { content } from "@/lib/content";
import PolicyCopy from "@/components/policies/PolicyCopy";
import { COMPANY_SOCIAL_IMAGE } from "@/data/seo";
import type { Metadata } from "next";
import PolicyPage from "@/components/policies/PolicyPage";
import { StorageSummary } from "@/components/StoragePreferences";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "How Macron Health Care uses browser storage and how to manage your preferences or clear saved data.",
  alternates: { canonical: "/cookie-policy" },
  openGraph: {
    siteName: "Macron Health Care", locale: "en_IN", type: "website",
    images: [COMPANY_SOCIAL_IMAGE],
    url: "/cookie-policy", title: "Cookie Policy | Macron Health Care", description: "How Macron Health Care uses browser storage and how to manage your preferences or clear saved data." },
};

export default async function CookiePolicy() {
  const copy=(await content()).site.cookies;
  return (
    <PolicyPage
      title={<>Cookie <em>policy</em></>}
      sections={[
        {
          id: "your-choice",
          title: "Cookies and browser storage",
          content: (
            <p><PolicyCopy text={copy["Cookies and browser storage"]} /></p>
          ),
        },
        {
          id: "preferences",
          title: "Your preferences",
          content: (
            <>
              <p><PolicyCopy text={copy["Your preferences"]} /></p>
              <StorageSummary />
            </>
          ),
        },
        {
          id: "controls",
          title: "Clearing your data",
          content: (
            <p><PolicyCopy text={copy["Clearing your data"]} /></p>
          ),
        },
      ]}
    />
  );
}