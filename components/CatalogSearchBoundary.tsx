"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import type { Product } from "@/data/products";
import CatalogHeader from "./CatalogHeader";
import ProductGrid from "./ProductGrid";
import styles from "./Catalog.module.css";

export type CatalogMode = "portfolio" | "presentation";
type CatalogProps = { products: Product[]; current: CatalogMode };

function FilteredCatalog(props: CatalogProps) {
  const params = useSearchParams();
  return <ProductGrid {...props} serializedSearchParams={params.toString()} />;
}

export default function Catalog(props: CatalogProps) {
  return (
    <div className={styles.catalog}>
      <div aria-hidden className={styles.progress} />
      <CatalogHeader current={props.current} products={props.products} />
      <div className={`mc-boundary ${styles.body}`}>
        <Suspense fallback={<ProductGrid {...props} />}>
          <FilteredCatalog {...props} />
        </Suspense>
      </div>
    </div>
  );
}