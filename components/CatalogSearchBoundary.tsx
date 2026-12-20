"use client";

import { useSearchParams } from "next/navigation";
import type { Product } from "@/data/products";
import CatalogHeader from "./CatalogHeader";
import ProductGrid from "./ProductGrid";
import styles from "./Catalog.module.css";

export type CatalogMode = "portfolio" | "presentation";
type CatalogProps = { products: Product[]; current: CatalogMode };

// These routes are rendered per request. Rendering a second, unfiltered
// grid as a Suspense fallback sends every card twice on a direct visit.
export default function Catalog(props: CatalogProps) {
  const params = useSearchParams();
  return (
    <div className={styles.catalog}>
      <div aria-hidden className={styles.progress} />
      <CatalogHeader current={props.current} products={props.products} />
      <div className={`mc-boundary ${styles.body}`}>
        <ProductGrid {...props} serializedSearchParams={params.toString()} />
      </div>
    </div>
  );
}