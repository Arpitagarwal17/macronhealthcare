"use client";

import RetailFacts from "./RetailFacts";
import WhatsAppIcon from "./WhatsAppIcon";
import { ArrowRight, Check, ChevronDown, Plus } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import type { Product } from "@/data/products";
import { useEnquiry } from "./WebsiteSettings";
import { thumbnailSet, thumbnailUrl } from "@/data/productUrls";
import { getProductImageAlt, getProductDisplayName } from "@/data/productMeta";
import Link from "next/link";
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
  priority?: boolean;
  search: string;
};

function Composition({ product }: { product:Product }) {
  const copy = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useEffect(()=>{
    const text = copy.current;
    if(!text || expanded) return;
    const measure = () => setOverflows(text.scrollHeight>text.clientHeight+1);
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    document.fonts.ready.then(measure);
    return ()=>observer.disconnect();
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

function ProductCard({product, aids, isInBasket, onAddToBasket, onRemoveFromBasket, priority, search}: Props) {
  const enquiry=useEnquiry(product.brandName);
  const anchor = useCatalogCardAnchor(product.slug);
  const routeBase = aids ? "/doctor-presentation" : "/product-portfolio";
  const photo = product.productImages?.[0];
  const useAid = aids || !photo;
  const target = {href:catalogueProductHref(routeBase, product.slug, search), prefetch:false} as const;
  const thumbnail = thumbnailUrl(product, useAid);
  const picture = <img src={thumbnail} srcSet={thumbnailSet(thumbnail)}
    sizes="(max-width:650px) 90vw, (max-width:1010px) 44vw, (max-width:1520px) 29vw, 425px"
    alt={getProductImageAlt(product, useAid)} width={800} height={450}
    loading={priority?"eager":"lazy"} fetchPriority={priority?"high":"low"} decoding="async" />;
  const label = `View ${getProductDisplayName(product)} ${aids?"presentation":"product details"}`;
  return (
    <article {...anchor} className={styles.card} data-selected={isInBasket} data-aid={useAid}>
      {(photo||product.visualAidImage) && <Link {...target} className={styles.picture} aria-label={label}>
        {priority ? picture : <NearPicture>{picture}</NearPicture>}
      </Link>}
      <div className={styles.details}>
        <div className={styles.brand}>
          <h3><Link {...target}>{product.brandName}</Link></h3>
          {product.dosageForm&&<span>{product.dosageForm}</span>}
        </div>
        {!aids && !photo && product.visualAidImage && <p className={styles.fallback}>Visual aid</p>}
        {product.composition && <Composition product={product} />}
        {!aids && <RetailFacts product={product} compact/>}
        <div className={styles.actions}>
          <Link {...target} className={styles.view}>
            {aids ? "View slide" : photo ? "View product" : "View details"}<ArrowRight size={18} aria-hidden/>
          </Link>
          {aids ? (
            <button type="button" aria-pressed={isInBasket}
              onClick={()=>isInBasket?onRemoveFromBasket(product.slug):onAddToBasket(product.slug)}>
              {isInBasket ? <Check size={17} aria-hidden /> : <Plus size={17} aria-hidden />}
              {isInBasket ? "Remove" : "Add"}
            </button>
          ) : !product.hidden?.enquiry && (
            <a className={styles.enquiry} href={enquiry}
              target="_blank" rel="noopener noreferrer" aria-label={`Enquire about ${product.brandName} on WhatsApp`}>
              <WhatsAppIcon size={18} /> Enquire
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default memo(ProductCard);
