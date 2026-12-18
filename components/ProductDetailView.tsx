import RetailFacts from "./RetailFacts";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import ProductDetailActions from "./ProductDetailActions";
import ZoomableVisualAid from "./ZoomableVisualAid";
import {
  ProductContextLink,
  ProductCounterpartLink,
  ProductDetailBackLink,
} from "./ProductNavigationLinks";
import { thumbnailUrl } from "@/data/productUrls";
import { getProductDisplayName, getProductImageAlt, splitComposition } from "@/data/productMeta";
import type { Product } from "@/data/products";
import { companyInfo } from "@/lib/content";
import type { ProductRouteBase } from "@/lib/productNavigation";
import mast from "./CatalogHeader.module.css";
import styles from "./ProductDetail.module.css";

type ProductDetailViewProps = {
  product: Product;
  previousProduct: Product | null;
  nextProduct: Product | null;
  relatedProducts: Product[];
  routeBase: ProductRouteBase;
  backLabel: string;
  showBasketAction: boolean;
};

export default async function ProductDetailView({
  product, previousProduct, nextProduct, relatedProducts, routeBase, backLabel, showBasketAction,
}: ProductDetailViewProps) {
  const company = await companyInfo();
  const ingredients = splitComposition(product.composition);
  const portfolio = routeBase === "/product-portfolio";
  const photo = portfolio ? product.productImages?.[0] : undefined;
  const hasImage=!!(photo||product.visualAidImage);
  const visualFallback = portfolio && !photo && hasImage;
  const showActions=showBasketAction||!product.hidden?.enquiry||(hasImage&&!product.hidden?.download)||!!product.visualAidImage;
  const fullName = getProductDisplayName(product);

  return (
    <article id={portfolio ? "product" : "visual-aid"} className={styles.page}>
      <header className={mast.mast}>
        <div className={mast.contours} aria-hidden />
        <div className={`mc-boundary ${styles.banner}`}>
          <div className={styles.row}>
            <ProductDetailBackLink routeBase={routeBase} slug={product.slug} fallbackLabel={backLabel} />
            <nav aria-label="Previous and next products">
              {previousProduct && (
                <ProductContextLink routeBase={routeBase} slug={previousProduct.slug}
                  title={previousProduct.brandName} aria-label={`Previous, ${previousProduct.brandName}`}>
                  <ArrowLeft size={18} aria-hidden/><span>Previous</span>
                </ProductContextLink>
              )}
              {nextProduct && (
                <ProductContextLink routeBase={routeBase} slug={nextProduct.slug}
                  title={nextProduct.brandName} aria-label={`Next, ${nextProduct.brandName}`}>
                  <span>Next</span><ArrowRight size={18} aria-hidden/>
                </ProductContextLink>
              )}
            </nav>
          </div>
          <h1 className={styles.title}>
            {product.brandName}{" "}
            {fullName !== product.brandName && <span>{product.dosageForm}</span>}
            {!portfolio && <span className="sr-only"> visual aid</span>}
          </h1>
        </div>
      </header>
      <div className={`mc-boundary ${styles.content}`}>
        <div className={styles.split} data-no-image={!hasImage}>
          {hasImage && <figure className={styles.visual}>
            <ZoomableVisualAid key={product.slug}
              src={photo?.src ?? product.visualAidImage}
              responsive={{
                thumbnail: thumbnailUrl(product, !photo),
                width: photo?.width ?? product.visualAidWidth,
                height: photo?.height ?? product.visualAidHeight,
              }}
              alt={getProductImageAlt(product, !photo)}
              imageKind={photo ? "product photo" : "visual aid"} />
            {visualFallback && <figcaption>Visual aid for {product.brandName}</figcaption>}
          </figure>}
          <section className={styles.info} aria-label="Product information">
            {product.composition && <div id="composition">
              <h2 id="formula-title">Composition</h2>
              <ul>
                {ingredients.map((ingredient,index) => <li key={index}>{ingredient}</li>)}
              </ul>
            </div>}
            {portfolio && <RetailFacts product={product}/>}
            {showActions && <div className={styles.actions}>
              <ProductDetailActions key={`${routeBase}/${product.slug}`} product={product}
                showBasketAction={showBasketAction} imageKind={photo ? "product image" : "visual aid"} />
              {product.visualAidImage && <ProductCounterpartLink routeBase={routeBase} slug={product.slug}
                preview={photo ? { thumb:thumbnailUrl(product,true), src: product.visualAidImage, width: product.visualAidWidth, alt: getProductImageAlt(product) } : undefined} />}
            </div>}
            {!product.hidden?.marketer && <p>Marketed by <Link href="/company-info">{company.displayName}</Link></p>}
          </section>
        </div>
        {!product.hidden?.related && relatedProducts.length > 0 && (
          <section className={styles.related}>
            <h2>{portfolio ? "Related products" : "Related visual aids"}</h2>
            <div>
              {relatedProducts.map(item => {
                const hasPhoto = portfolio && !!item.productImages?.[0];
                return (
                  <ProductContextLink key={item.slug} routeBase={routeBase} slug={item.slug} prefetch={false}>
                    {(hasPhoto||item.visualAidImage) && <img src={thumbnailUrl(item, !hasPhoto)}
                      alt={getProductImageAlt(item, !hasPhoto)} width={800} height={450} loading="lazy" decoding="async" />}
                    <h3>{item.brandName}<ArrowRight size={18} aria-hidden /></h3>
                    {item.dosageForm && <p>{item.dosageForm}{portfolio && !hasPhoto && item.visualAidImage ? " · Visual aid" : ""}</p>}
                  </ProductContextLink>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}