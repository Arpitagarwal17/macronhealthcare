"use client";

import { productCategoryFilters, type ProductCategoryFilter } from "@/data/productCategories";
import { therapeuticAreas, type TherapeuticArea } from "@/data/productMeta";

export type TherapeuticFilter = "All" | TherapeuticArea;
export type CatalogFilterKey = "category" | "therapeutic" | "q";

// Changing a local filter never needs a new page load. Read the current URL for
// each edit so rapid keystrokes and consecutive filter changes stay together.
function updateURL(edit: (params: URLSearchParams) => void) {
  const params = new URLSearchParams(window.location.search);
  edit(params);
  const search = params.toString();
  window.history.replaceState(null, "", window.location.pathname + (search ? "?" + search : ""));
}

export function useCatalogFilters(serializedSearchParams = "") {
  const search = new URLSearchParams(serializedSearchParams);
  const category = search.get("category") as ProductCategoryFilter;
  const area = search.get("therapeutic") as TherapeuticArea;
  const selectedCategory = productCategoryFilters.includes(category) ? category : "All";
  const selectedTherapeuticArea: TherapeuticFilter = therapeuticAreas.includes(area) ? area : "All";
  const query = search.get("q") ?? "";

  function replaceFilter(key: CatalogFilterKey, value: string) {
    updateURL(params => {
      if (!value || (key !== "q" && value === "All")) params.delete(key);
      else params.set(key, value);
    });
  }
  function resetFilters() {
    updateURL(params => ["q", "category", "therapeutic"].forEach(key => params.delete(key)));
  }

  return { query, selectedCategory, selectedTherapeuticArea, replaceFilter, resetFilters };
}