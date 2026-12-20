"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, type MouseEvent, useMemo, useRef, type CSSProperties } from "react";
import { ArrowRight, Check, Plus, RotateCcw, SearchX } from "lucide-react";
import { getProductCategory, productCategories } from "@/data/productCategories";
import { getTherapeuticArea } from "@/data/productMeta";
import type { Product } from "@/data/products";
import {useWebsite} from "./WebsiteSettings";
import { useBasket } from "./useBasket";
import { useCatalogFilters } from "./useCatalogFilters";
import type { CatalogMode } from "./CatalogSearchBoundary";
import CatalogFilters from "./CatalogFilters";
import BasketFloatingButton from "./BasketFloatingButton";
import { productSlug } from "@/data/productUrls";
import { brandIndex, matchBrands } from "@/lib/brandSearch";
import ProductCard from "./ProductCard";
import WhatsAppIcon from "./WhatsAppIcon";
import styles from "./Catalog.module.css";

type Props = { products: Product[]; current: CatalogMode; serializedSearchParams?: string };
const byName = new Intl.Collator("en", {numeric:true, sensitivity:"base"});
const normalize = (value: string) => value.toLowerCase()
  .replace(/(\d)[.,](?=\d)/g, "$1·").replace(/[^\p{L}\p{N}·]+/gu, "");

export default function ProductGrid({ products, current, serializedSearchParams = "" }: Props) {
  const {visibility:v}=useWebsite();
  const aids = current === "presentation";
  const filters = useCatalogFilters(serializedSearchParams);
  const { query, selectedCategory, selectedTherapeuticArea, resetFilters } = filters;
  const { addProduct, addProducts, removeProduct, count, hasProduct } = useBasket(aids);
  const router = useRouter();
  // Share routing across the three anchors per card, keeping native new-tab
  // behaviour and real URLs for crawlers and keyboard users.
  const openProduct = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.currentTarget;
    if (link.target || link.hasAttribute("download") || link.origin !== location.origin) return;
    event.preventDefault();
    router.push(link.pathname + link.search + link.hash);
  }, [router]);
  const start = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);

  const catalogue = useMemo(()=>products.map(product => {
    const category = product.hidden?.category?"More products":product.category ?? getProductCategory(product.dosageForm);
    const area = product.hidden?.area?"":getTherapeuticArea(product);
    const searchable = [product.composition, product.dosageForm, category, area].map(normalize);
    return {product, category, area, searchable, slug:productSlug(product.slug)};
  }),[products]);
  const searching = !!query.trim();
  const names = useMemo(() => searching ? brandIndex(catalogue
    .filter(({product}) => !product.hidden?.name && product.brandName.trim())
    .map(({product,slug}) => ({name:product.brandName, form:product.dosageForm, slug}))) : [],
    [catalogue, searching]);
  const { groups, matches, approximate } = useMemo(()=>{
    const text = normalize(query);
    const eligible = catalogue.filter(entry =>
      (selectedCategory==="All" || selectedCategory===entry.category) &&
      (selectedTherapeuticArea==="All" || selectedTherapeuticArea===entry.area)
    );
    // Keep ingredient and category searches literal. When the navbar is
    // submitted without choosing an option, offer the same possible names.
    const result = matchBrands(names, query);
    const slugs = new Set(result.matches.map(item => item.slug));
    let matches = !text ? eligible : eligible.filter(entry =>
      (!result.approximate && slugs.has(entry.slug)) || entry.searchable.some(field => field.includes(text)));
    const approximate = !matches.length && result.approximate;
    if (approximate) matches = eligible.filter(entry => slugs.has(entry.slug));
    const groups = [...productCategories,"More products"].map(name=>({
      name,
      entries:matches.filter(entry=>entry.category===name)
        .sort((a,b)=>byName.compare(a.product.brandName,b.product.brandName)),
    })).filter(group=>group.entries.length>0);
    return { groups, matches, approximate };
  },[catalogue, names, query, selectedCategory, selectedTherapeuticArea]);

  const params = new URLSearchParams();
  if (selectedCategory !== "All") params.set("category", selectedCategory);
  if (selectedTherapeuticArea !== "All") params.set("therapeutic", selectedTherapeuticArea);
  if (query) params.set("q", query);
  const search = params.toString();
  const otherHref = (aids ? "/product-portfolio" : "/doctor-presentation") + (search ? "?" + search : "");
  const allSelected = aids && matches.length>0 && matches.every(({product})=>hasProduct(product.slug));

  // Keep the first matching row in reach when filtering midway through the catalogue.
  const previousSearch = useRef(search);
  useEffect(()=>{
    if(previousSearch.current === search) return;
    previousSearch.current = search;
    if(start.current && !location.hash && start.current.getBoundingClientRect().top < 0) {
      start.current.scrollIntoView({block:"start",behavior:"instant"});
    }
  },[search]);

  useEffect(()=>{
    const container = results.current;
    if (!container || !("IntersectionObserver" in window)) return;
    const watcher = new IntersectionObserver(entries=>{
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if(!entry.isIntersecting && entry.boundingClientRect.top > 0) {
          el.dataset.in = "waiting";
          continue;
        }
        el.dataset.in = el.dataset.in === "waiting" ? "true" : "visible";
        watcher.unobserve(el);
      }
    },{rootMargin:"0px 0px 42px 0px"});
    container.querySelectorAll<HTMLElement>("[data-reveal]").forEach(el=>{
      if (el.dataset.in === "true" || el.dataset.in === "visible") return;
      watcher.observe(el);
    });
    return ()=>watcher.disconnect();
  },[groups]);

  return (
    <>
      <div ref={start} className={styles.origin} />
      <div className={styles.tools} data-selection={aids && count>0}>
        <CatalogFilters {...filters} aids={aids} idPrefix={aids?"doctor-presentation-filter":"portfolio-filter"}
          resultCount={matches.length} totalCount={products.length}/>
        {aids && <BasketFloatingButton count={count}/>}
      </div>
      {!aids && <svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}>
        <symbol id="catalog-whatsapp" viewBox="0 0 32 32"><WhatsAppIcon size={32}/></symbol>
      </svg>}
      {search && matches.length>0 && (
        <div className={styles.applied}>
          <span>{matches.length} {approximate
            ? (matches.length===1?"possible match":"possible matches")
            : (matches.length===1?"result":"results")}</span>
          <button onClick={resetFilters} type="button"><RotateCcw size={15} aria-hidden/>Reset filters</button>
        </div>
      )}
      <div className={styles.results} ref={results}>
        {groups.length>0 ? groups.map(({name,entries},sectionIndex)=>(
          <section key={name} className={styles.section} aria-labelledby={`group-${sectionIndex}`}>
            <div className={styles.groupHeading}>
              <h2 id={`group-${sectionIndex}`}>{name}</h2>
              <i aria-hidden />
              {sectionIndex===0 && (
                <div className={styles.shortcuts}>
                  {aids && (
                    <button type="button" disabled={allSelected}
                      onClick={()=>addProducts(matches.map(({product})=>product.slug))}>
                      {allSelected?<Check size={17} aria-hidden/>:<Plus size={17} aria-hidden/>}
                      {allSelected ? "All selected" : "Select all"}
                    </button>
                  )}
                  {(aids||v.aid)&&<Link href={otherHref} prefetch={false}>
                    {aids?"Products":"Visual Aids"}<ArrowRight size={17} aria-hidden/>
                  </Link>}
                </div>
              )}
            </div>
            <div className={styles.grid}>
              {entries.map(({product},index)=>(
                <div className={styles.reveal} data-reveal="" key={product.slug}
                  style={{"--order":index%3,"--pair":index%2} as CSSProperties}>
                  <ProductCard product={product} aids={aids} openProduct={openProduct} search={serializedSearchParams}
                    isInBasket={aids && hasProduct(product.slug)}
                    onAddToBasket={addProduct} onRemoveFromBasket={removeProduct}
                    priority={sectionIndex===0 && index===0}/>
                </div>
              ))}
            </div>
          </section>
        )) : (
          <div className={styles.empty}>
            <SearchX size={34} strokeWidth={1.5} aria-hidden/>
            <h2>No matches found</h2>
            <button type="button" onClick={resetFilters}><RotateCcw size={16} aria-hidden/>Reset filters</button>
          </div>
        )}
      </div>
    </>
  );
}
