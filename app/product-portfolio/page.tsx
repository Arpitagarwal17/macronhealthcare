import { CATALOGUE_SOCIAL_IMAGE } from "@/data/seo";
import { catalogueList } from "@/lib/productSeo";
import type { Metadata } from "next";
import Catalog from "@/components/CatalogSearchBoundary";
import { catalog, content } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const {catalogue, company}=(await content()).site;
  const title=catalogue.portfolioTitle,description=catalogue.portfolioText;
  return {title,description,alternates:{canonical:"/product-portfolio"},
    openGraph:{siteName:company.name,locale:"en_IN",type:"website",url:"/product-portfolio",images:[CATALOGUE_SOCIAL_IMAGE],title:title+" | "+company.name,description}};
}

export default async function ProductPortfolioPage() {
  const products=await catalog(false);
  const list = await catalogueList(products, false);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(list).replace(/</g, "\\u003c"),
      }} />
      <Catalog current="portfolio" products={products} />
    </>
  );
}