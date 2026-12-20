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
import { RelatedPreview } from "./story/NearPicture";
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

// Keep the approved wording and units intact, including decimals and salts.
function ingredientText(text: string) {
  return text.split(/(\b\d+(?:\.\d+)?\s*(?:(?:mcg|mg|gm|g|ml|IU|kcal|million spores)\b|I\.U\.|%(?: w\/v)?))/gi)
    .map((part, index) => index % 2 ? <strong key={index}>{part}</strong> : part);
}

export default async function ProductDetailView({
  product, previousProduct, nextProduct, relatedProducts, routeBase, backLabel, showBasketAction,
}: ProductDetailViewProps) {
  const company = await companyInfo();
  const ingredients = splitComposition(product.composition);
  const portfolio = routeBase === "/product-portfolio";
  const area = portfolio && !product.hidden?.area ? product.area : undefined;
  // A liquid's stated volume applies to the whole list, not just its first item.
  const basis = portfolio && ingredients[0]?.match(/^(?:Each|Per) [^:]+: /)?.[0];
  if (basis) ingredients[0] = ingredients[0].slice(basis.length);
  const unit = basis || (/\btablets?$/i.test(product.dosageForm) ? "Per tablet"
    : /\bcapsules?$/i.test(product.dosageForm) ? "Per capsule" : "");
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
    <p className={styles.marketer}>Marketed by <Link prefetch={false} href="/company-info">{company.displayName}</Link></p>
  );

  return (
    <article id={portfolio ? "product" : "visual-aid"} className={styles.page}>
      <header className={mast.mast}>
        <div className={mast.contours} aria-hidden />
        <div className={`mc-boundary ${styles.banner}`}>
          <div className={styles.row} data-nosnippet="">
            <ProductDetailBackLink routeBase={routeBase} slug={product.slug} fallbackLabel={backLabel} />
            <nav aria-label="Previous and next products">
              {previousProduct && (
                <ProductContextLink prefetch={false} routeBase={routeBase} slug={previousProduct.slug}
                  title={previousProduct.brandName} aria-label={`Previous, ${previousProduct.brandName}`}>
                  <ArrowLeft size={18} aria-hidden/><span data-nosnippet="">Previous</span>
                </ProductContextLink>
              )}
              {nextProduct && (
                <ProductContextLink prefetch={false} routeBase={routeBase} slug={nextProduct.slug}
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
              {portfolio && (area || unit) && (
                <p className={styles.context}>
                  {area && <span><span className="sr-only">Therapeutic area </span>{area}</span>}
                  {unit && <span>{unit}</span>}
                </p>
              )}
              <ul>
                {ingredients.map((ingredient,index) => (
                  <li key={index} className={index === 0 && ingredient.includes(":") ? styles.intro : undefined}>
                    {portfolio ? ingredientText(ingredient) : ingredient}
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
          <section className={styles.related} data-nosnippet="">
            <h2>{portfolio ? "Related products" : "Related visual aids"}</h2>
            <div>
              {relatedProducts.map(item => {
                const hasPhoto = portfolio && !!item.productImages?.[0];
                const thumbnail = thumbnailUrl(item, !hasPhoto);
                return (
                  <ProductContextLink key={item.slug} routeBase={routeBase} slug={item.slug} prefetch={false}>
                    {(hasPhoto||item.visualAidImage) && <RelatedPreview className={styles.relatedPreview} src={thumbnail}/>}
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
