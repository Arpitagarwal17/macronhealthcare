import { content } from "@/lib/content";
import PolicyCopy from "@/components/policies/PolicyCopy";
import { pageMetadata, PageSchema } from "@/lib/pageMetadata";
import Link from "next/link";
import PolicyPage, { Email } from "@/components/policies/PolicyPage";

export function generateMetadata() {
  return pageMetadata("privacy");
}

export default async function PrivacyPolicy() {
  const copy=(await content()).site.privacy;
  return (
    <>
    <PageSchema page="privacy" />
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
    </>
  );
}
