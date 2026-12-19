import { content } from "@/lib/content";
import PolicyCopy from "@/components/policies/PolicyCopy";
import { pageMetadata, PageSchema } from "@/lib/pageMetadata";
import PolicyPage from "@/components/policies/PolicyPage";
import { StorageSummary } from "@/components/StoragePreferences";

export function generateMetadata() {
  return pageMetadata("cookies");
}

export default async function CookiePolicy() {
  const copy=(await content()).site.cookies;
  return (
    <>
    <PageSchema page="cookies" />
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
    </>
  );
}
