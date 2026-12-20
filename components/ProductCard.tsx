"use client";

import RetailFacts from "./RetailFacts";
import { ArrowRight, Check, ChevronDown, Plus } from "lucide-react";
import { memo, useEffect, useRef, useState, type MouseEventHandler } from "react";
import type { Product } from "@/data/products";
import { useEnquiry } from "./WebsiteSettings";
import { thumbnailSet, thumbnailUrl } from "@/data/productUrls";
import { getProductImageAlt, getProductDisplayName } from "@/data/productMeta";
import { catalogueProductHref } from "@/lib/productNavigation";
import NearPicture from "./story/NearPicture";
import { useCatalogCardAnchor } from "./useCatalogCardAnchor";
import styles from "./Catalog.module.css";

type Props = {
  product: Product;
  aids: boolean;
  isInBasket: boolean;
  onAddToBasket: (slug: string) => void;
  onRemoveFromBasket: (slug: string) => void;
  openProduct: MouseEventHandler<HTMLAnchorElement>;
  priority?: boolean;
  search: string;
};

// One observer per catalogue, even when the full range is displayed. A
// skipped card doesn't need to lay out its text until it approaches the screen.
const overflowChecks = new Map<Element, (overflow: boolean) => void>();
let sizes: ResizeObserver | undefined;
let nearby: IntersectionObserver | undefined;

function observeComposition(text: HTMLElement, update: (overflow: boolean) => void) {
  if (!sizes) {
    sizes = new ResizeObserver(entries => {
      for (const {target} of entries) {
        overflowChecks.get(target)?.(target.scrollHeight > target.clientHeight + 1);
      }
    });
    if ("IntersectionObserver" in window) {
      nearby = new IntersectionObserver(entries => {
        for (const {target, isIntersecting} of entries) {
          if (isIntersecting && overflowChecks.has(target)) sizes?.observe(target);
          else sizes?.unobserve(target);
        }
      }, {rootMargin: "480px 0px"});
    }
  }
  overflowChecks.set(text, update);
  if (nearby) nearby.observe(text);
  else sizes.observe(text);
  return () => {
    overflowChecks.delete(text);
    nearby?.unobserve(text);
    sizes?.unobserve(text);
    if (!overflowChecks.size) {
      sizes?.disconnect();
      nearby?.disconnect();
      sizes = nearby = undefined;
    }
  };
}

function Composition({ product }: { product:Product }) {
  const copy = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useEffect(()=>{
    const text = copy.current;
    if(!text || expanded) return;
    return observeComposition(text, setOverflows);
  },[expanded]);
  const id = "composition-" + product.slug;
  return (
    <div className={styles.composition}>
      <p id={id} ref={copy} data-open={expanded}>{product.composition}</p>
      {(overflows || expanded) && (
        <button type="button" onClick={()=>setExpanded(!expanded)}
          aria-controls={id} aria-expanded={expanded}>
          {expanded ? "Show less" : "Show more"}<ChevronDown size={15} aria-hidden/>
        </button>
      )}
    </div>
  );
}

function ProductCard({product, aids, isInBasket, onAddToBasket, onRemoveFromBasket, openProduct, priority, search}: Props) {
  const enquiry=useEnquiry(product.brandName);
  const anchor = useCatalogCardAnchor(product.slug);
  const routeBase = aids ? "/doctor-presentation" : "/product-portfolio";
  const photo = product.productImages?.[0];
  const useAid = aids || !photo;
  const target = {href:catalogueProductHref(routeBase, product.slug, search), onClick:openProduct};
  const thumbnail = thumbnailUrl(product, useAid);
  const picture = <img src={thumbnail} srcSet={thumbnailSet(thumbnail)}
    sizes="(max-width:650px) 90vw, (max-width:1010px) 44vw, (max-width:1520px) 29vw, 425px"
    alt={getProductImageAlt(product, useAid)} width={800} height={450}
    loading={priority?"eager":"lazy"} fetchPriority={priority?"high":"low"} decoding="async" />;
  const label = `View ${getProductDisplayName(product)} ${aids?"presentation":"product details"}`;
  return (
    <article {...anchor} className={styles.card} data-selected={isInBasket} data-aid={useAid}>
      {(photo||product.visualAidImage) && <a {...target} className={styles.picture} aria-label={label}>
        {priority ? picture : <NearPicture>{picture}</NearPicture>}
      </a>}
      <div className={styles.details}>
        <div className={styles.brand}>
          <h3><a {...target}>{product.brandName}</a></h3>
          {product.dosageForm&&<span>{product.dosageForm}</span>}
        </div>
        {!aids && !photo && product.visualAidImage && <p className={styles.fallback}>Visual aid</p>}
        {product.composition && <Composition product={product} />}
        {!aids && <RetailFacts product={product} compact/>}
        <div className={styles.actions}>
          <a {...target} className={styles.view}>
            {aids ? "View slide" : photo ? "View product" : "View details"}<ArrowRight size={18} aria-hidden/>
          </a>
          {aids ? (
            <button type="button" aria-pressed={isInBasket}
              onClick={()=>isInBasket?onRemoveFromBasket(product.slug):onAddToBasket(product.slug)}>
              {isInBasket ? <Check size={17} aria-hidden /> : <Plus size={17} aria-hidden />}
              {isInBasket ? "Remove" : "Add"}
            </button>
          ) : !product.hidden?.enquiry && (
            <a className={styles.enquiry} href={enquiry}
              target="_blank" rel="noopener noreferrer" aria-label={`Enquire about ${product.brandName} on WhatsApp`}>
              <svg width="18" height="18" aria-hidden="true" focusable="false"><use href="#catalog-whatsapp" /></svg> Enquire
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default memo(ProductCard);
