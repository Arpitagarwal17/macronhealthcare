import { normalizeProductSlugs } from "./productSlugs";

export const BASKET_KEY = "macron-presentation-basket";
export const PREFERENCE_KEY = "macron-basket-preference";
export const BASKET_EVENT = "macron-presentation-basket-change";
export const PREFERENCE_EVENT = "macron-preference-change";
export type StorageChoice = "tab" | "remember";

// The active selection is temporary by default. Named sets are a separate,
// explicit Save action. No tracking IDs are generated.
let volatileBasket: string[] | null = null;

// If the browser blocks storage, an explicit choice can still complete
// the prompt for this page. Never grant persistence on a failed save.
let temporaryOnly = false;
export function applyTemporaryChoice() {
  temporaryOnly = true;
  window.dispatchEvent(new Event(PREFERENCE_EVENT));
  window.dispatchEvent(new Event(BASKET_EVENT));
}
function store(type: StorageChoice) {
  return type === "remember" ? window.localStorage : window.sessionStorage;
}
export function readChoice(): StorageChoice | null {
  if (temporaryOnly) return "tab";
  try {
    const value = window.localStorage.getItem(PREFERENCE_KEY);
    return value === "remember" || value === "tab" ? value : null;
  } catch { return null; }
}
export function readBasketSlugs(): string[] {
  if (typeof window === "undefined") return [];
  if (volatileBasket) return volatileBasket;
  try {
    const value = store(readChoice() ?? "tab").getItem(BASKET_KEY);
    if (!value) return [];
    const slugs: unknown = JSON.parse(value);
    return Array.isArray(slugs) ? normalizeProductSlugs(slugs) : [];
  } catch { return []; }
}
function putBasket(choice: StorageChoice, slugs: string[]) {
  if (slugs.length) store(choice).setItem(BASKET_KEY, JSON.stringify(slugs));
  else store(choice).removeItem(BASKET_KEY);
}
export function writeBasketSlugs(slugs: string[]) {
  try {
    putBasket(readChoice() ?? "tab", slugs);
    volatileBasket = null;
  } catch {
    // Keep selection usable within the current page when browser storage is blocked.
    volatileBasket = slugs;
  }
  window.dispatchEvent(new Event(BASKET_EVENT));
}
export function setStorageChoice(choice: StorageChoice) {
  const previous = readChoice();
  const current = readBasketSlugs();
  try {
    if (choice === "remember") {
      window.localStorage.setItem(PREFERENCE_KEY, choice);
      try { putBasket("remember", current); }
      catch (error) {
        if (previous) window.localStorage.setItem(PREFERENCE_KEY, previous);
        else window.localStorage.removeItem(PREFERENCE_KEY);
        throw error;
      }
      volatileBasket = null;
      try { window.sessionStorage.removeItem(BASKET_KEY); } catch {}
    } else {
      // Remove the persistent selection on withdrawal, including a basket
      // stored by an older version of this preview.
      window.localStorage.removeItem(BASKET_KEY);
      window.localStorage.setItem(PREFERENCE_KEY, choice);
      try { putBasket("tab", current); volatileBasket = null; }
      catch { volatileBasket = current; }
    }
    temporaryOnly = false;
    return true;
  } catch { return false; }
  finally {
    window.dispatchEvent(new Event(PREFERENCE_EVENT));
    window.dispatchEvent(new Event(BASKET_EVENT));
  }
}