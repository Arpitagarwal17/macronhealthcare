import { content } from "@/lib/content";
import PolicyCopy from "@/components/policies/PolicyCopy";
import { pageMetadata, PageSchema } from "@/lib/pageMetadata";
import PolicyPage, { Email } from "@/components/policies/PolicyPage";

export function generateMetadata() {
  return pageMetadata("terms");
}

export default async function Terms() {
  const copy=(await content()).site.terms;
  return (
    <>
    <PageSchema page="terms" />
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
    </>
  );
}
