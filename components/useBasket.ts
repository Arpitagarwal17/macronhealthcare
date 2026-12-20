"use client";

import { useCallback, useEffect, useState } from "react";
import { normalizeProductSlugs } from "@/lib/productSlugs";

import { BASKET_KEY, BASKET_EVENT, PREFERENCE_KEY, readBasketSlugs, writeBasketSlugs } from "@/lib/basketStorage";

type BasketUpdate = string[] | ((currentSlugs: string[]) => string[]);

export function useBasket(enabled = true) {
  const [basketSlugs, setBasketSlugs] = useState<string[]>([]);
  const [isReady, setIsReady] = useState(false);

  const syncBasket = useCallback(() => {
    setBasketSlugs(readBasketSlugs());
  }, []);

  useEffect(() => {
    if (!enabled) return;
    syncBasket();
    setIsReady(true);

    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === BASKET_KEY || event.key === PREFERENCE_KEY) {
        syncBasket();
      }
    };

    const onBasketChange = () => {
      syncBasket();
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(BASKET_EVENT, onBasketChange);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(BASKET_EVENT, onBasketChange);
    };
  }, [enabled, syncBasket]);

  const commitBasket = useCallback((update: BasketUpdate) => {
    const currentSlugs = readBasketSlugs();
    const nextSlugs =
      typeof update === "function" ? update(currentSlugs) : update;
    const normalizedSlugs = normalizeProductSlugs(nextSlugs);

    writeBasketSlugs(normalizedSlugs);
    setBasketSlugs(normalizedSlugs);
  }, []);

  const addProduct = useCallback(
    (slug: string) => {
      commitBasket((currentSlugs) =>
        currentSlugs.includes(slug) ? currentSlugs : [...currentSlugs, slug],
      );
    },
    [commitBasket],
  );

  const addProducts = useCallback(
    (slugs: string[]) => {
      commitBasket((currentSlugs) => [...currentSlugs, ...slugs]);
    },
    [commitBasket],
  );

  const removeProduct = useCallback(
    (slug: string) => {
      commitBasket((currentSlugs) =>
        currentSlugs.filter((currentSlug) => currentSlug !== slug),
      );
    },
    [commitBasket],
  );

  const clearBasket = useCallback(() => {
    commitBasket([]);
  }, [commitBasket]);

  const replaceBasket = useCallback(
    (slugs: string[]) => {
      commitBasket(slugs);
    },
    [commitBasket],
  );

  const moveProduct = useCallback(
    (slug: string, direction: -1 | 1) => {
      commitBasket((currentSlugs) => {
        const currentIndex = currentSlugs.indexOf(slug);
        const nextIndex = currentIndex + direction;

        if (
          currentIndex < 0 ||
          nextIndex < 0 ||
          nextIndex >= currentSlugs.length
        ) {
          return currentSlugs;
        }

        const nextSlugs = [...currentSlugs];
        [nextSlugs[currentIndex], nextSlugs[nextIndex]] = [
          nextSlugs[nextIndex],
          nextSlugs[currentIndex],
        ];

        return nextSlugs;
      });
    },
    [commitBasket],
  );

  const hasProduct = useCallback(
    (slug: string) => basketSlugs.includes(slug),
    [basketSlugs],
  );

  return {
    slugs: basketSlugs,
    count: basketSlugs.length,
    isReady,
    addProduct,
    addProducts,
    removeProduct,
    clearBasket,
    replaceBasket,
    moveProduct,
    hasProduct,
  };
}