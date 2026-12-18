import { CATALOGUE_SOCIAL_IMAGE } from "@/data/seo";
import { catalogueList } from "@/lib/productSeo";
import type { Metadata } from "next";
import Catalog from "@/components/CatalogSearchBoundary";
import { catalog, content } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const {catalogue, company}=(await content()).site;
  const title=catalogue.visualTitle,description=catalogue.visualText;
  return {title,description,alternates:{canonical:"/doctor-presentation"},
    openGraph:{siteName:company.name,locale:"en_IN",type:"website",url:"/doctor-presentation",images:[CATALOGUE_SOCIAL_IMAGE],title:title+" | "+company.name,description}};
}

export default async function DoctorPresentationPage() {
  const products=await catalog(true);
  const list = await catalogueList(products, true);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(list).replace(/</g, "\\u003c"),
      }} />
      <Catalog current="presentation" products={products} />
    </>
  );
}