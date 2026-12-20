import { catalogueList } from "@/lib/productSeo";
import { pageMetadata, PageSchema } from "@/lib/pageMetadata";
import Catalog from "@/components/CatalogSearchBoundary";
import { catalog, catalogCards } from "@/lib/content";

export function generateMetadata() {
  return pageMetadata("visual");
}

export default async function DoctorPresentationPage() {
  const products=await catalog(true);
  const list = await catalogueList(products, true);
  return (
    <>
      <PageSchema page="visual" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(list).replace(/</g, "\\u003c"),
      }} />
      <Catalog current="presentation" products={catalogCards(products)} />
    </>
  );
}
