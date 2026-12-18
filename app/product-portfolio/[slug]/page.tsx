import { productSlug } from "@/data/productUrls";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductDetailView from "@/components/ProductDetailView";
import { getTherapeuticArea } from "@/data/productMeta";
import { catalog } from "@/lib/content";
import { getProductMetadata, getProductStructuredData } from "@/lib/productSeo";

type ProductPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const products=await catalog(false);
  const { slug } = await params;
  const product = products.find((item) => productSlug(item.slug) === slug);

  if (!product) {
    return { title: "Product Not Found" };
  }

  return getProductMetadata(product);
}

export default async function ProductPortfolioDetailPage({
  params,
}: ProductPageProps) {
  const products=await catalog(false);
  const { slug } = await params;
  const productIndex = products.findIndex((item) => productSlug(item.slug) === slug);
  const product = products[productIndex];

  if (!product) {
    notFound();
  }

  const therapeuticArea = getTherapeuticArea(product);
  const relatedProducts = products
    .filter(
      (item) =>
        item.slug !== product.slug &&
        !product.hidden?.area && !item.hidden?.area && getTherapeuticArea(item) === therapeuticArea,
    )
    .sort((first, second) => first.brandName.localeCompare(second.brandName))
    .slice(0, 4);

  const structuredData = await getProductStructuredData(product);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetailView
        product={product}
        previousProduct={productIndex > 0 ? products[productIndex - 1] : null}
        nextProduct={
          productIndex < products.length - 1 ? products[productIndex + 1] : null
        }
        relatedProducts={relatedProducts}
        routeBase="/product-portfolio"
        backLabel="Product portfolio"
        showBasketAction={false}
      />
    </>
  );
}