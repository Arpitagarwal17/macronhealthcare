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
import { thumbnailSet, thumbnailUrl } from "@/data/productUrls";
import NearPicture from "./story/NearPicture";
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
  // Long formulas need the full height beside the photo. Keep the same
  // controls and links, but give them a row under both panels.
  const extended = hasImage && ingredients.length >= 5;
  const counterpart = product.visualAidImage && (
    <ProductCounterpartLink routeBase={routeBase} slug={product.slug}
      preview={photo ? { thumb:thumbnailUrl(product,true), src: product.visualAidImage, width: product.visualAidWidth, alt: getProductImageAlt(product) } : undefined} />
  );
  const actions = showActions && (
    <div className={styles.actions} data-nosnippet="">
      {portfolio && counterpart}
      <ProductDetailActions key={`${routeBase}/${product.slug}`} product={product}
        showBasketAction={showBasketAction} imageKind={photo ? "product image" : "visual aid"} />
      {!portfolio && counterpart}
    </div>
  );
  const marketer = !product.hidden?.marketer && (
    <p className={styles.marketer}>Marketed by <Link href="/company-info">{company.displayName}</Link></p>
  );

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
                  <ArrowLeft size={18} aria-hidden/><span data-nosnippet="">Previous</span>
                </ProductContextLink>
              )}
              {nextProduct && (
                <ProductContextLink routeBase={routeBase} slug={nextProduct.slug}
                  title={nextProduct.brandName} aria-label={`Next, ${nextProduct.brandName}`}>
                  <span data-nosnippet="">Next</span><ArrowRight size={18} aria-hidden/>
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
        <div className={`${styles.split}${extended ? " " + styles.extended : ""}`}
          data-no-image={!hasImage} data-columns={ingredients.length >= 12 ? 2 : 1}>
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
            {product.composition && <div id="composition" className={styles.formula}>
              <h2 id="formula-title">Composition</h2>
              <ul>
                {ingredients.map((ingredient,index) => (
                  <li key={index} className={index === 0 && ingredient.includes(":") ? styles.intro : undefined}>
                    {ingredient}
                  </li>
                ))}
              </ul>
            </div>}
            {portfolio && <RetailFacts product={product}/>}
            {!extended && <>{actions}{marketer}</>}
          </section>
          {extended && (actions || marketer) && (
            <div className={styles.toolbar}>{actions}{marketer}</div>
          )}
        </div>
        {!product.hidden?.related && relatedProducts.length > 0 && (
          <section className={styles.related}>
            <h2>{portfolio ? "Related products" : "Related visual aids"}</h2>
            <div>
              {relatedProducts.map(item => {
                const hasPhoto = portfolio && !!item.productImages?.[0];
                const thumbnail = thumbnailUrl(item, !hasPhoto);
                return (
                  <ProductContextLink key={item.slug} routeBase={routeBase} slug={item.slug} prefetch={false}>
                    {(hasPhoto||item.visualAidImage) && <NearPicture>
                      <img src={thumbnail} srcSet={thumbnailSet(thumbnail)}
                        sizes="auto, (max-width:540px) 90vw, (max-width:1020px) 44vw, (max-width:1500px) 22vw, 330px"
                        alt={getProductImageAlt(item, !hasPhoto)} width={800} height={450}
                        fetchPriority="low" loading="lazy" decoding="async" />
                    </NearPicture>}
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
