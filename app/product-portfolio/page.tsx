import { catalogueList } from "@/lib/productSeo";
import { pageMetadata, PageSchema } from "@/lib/pageMetadata";
import Catalog from "@/components/CatalogSearchBoundary";
import { catalog, catalogCards } from "@/lib/content";

export function generateMetadata() {
  return pageMetadata("portfolio");
}

export default async function ProductPortfolioPage() {
  const products=await catalog(false);
  const list = await catalogueList(products, false);
  return (
    <>
      <PageSchema page="portfolio" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(list).replace(/</g, "\\u003c"),
      }} />
      <Catalog current="portfolio" products={catalogCards(products)} />
    </>
  );
}
