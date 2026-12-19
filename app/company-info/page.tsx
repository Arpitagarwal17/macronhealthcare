import { pageMetadata, PageSchema } from "@/lib/pageMetadata";
import CompanyInfoContent from "@/components/CompanyInfoContent";

export function generateMetadata() {
  return pageMetadata("company");
}

export default function CompanyInfoPage() {
  return <><PageSchema page="company" /><CompanyInfoContent /></>;
}
