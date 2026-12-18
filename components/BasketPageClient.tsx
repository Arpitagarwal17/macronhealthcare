"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Download,
  FolderOpen,
  GripVertical,
  Play,
  Presentation,
  Share2,
  Trash2,
} from "lucide-react";
import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { exportBasketAsPdf, exportBasketAsPpt } from "@/components/exportBasket";
import type { Product } from "@/data/products";
import ExportNameDialog, { exportLabels, type ExportAction } from "./ExportNameDialog";
import ui from "./Basket.module.css";
import mast from "./CatalogHeader.module.css";
import styles from "./ProductDetail.module.css";
import PresentationViewer from "@/components/PresentationViewer";
import { useBasket } from "@/components/useBasket";
import { useSavedBaskets } from "@/components/useSavedBaskets";
import { normalizeProductSlugs } from "@/lib/productSlugs";
import { thumbnailUrl } from "@/data/productUrls";
import { getProductImageAlt } from "@/data/productMeta";

const PRESENTATION_HISTORY_KEY = "__macronPresentationViewer";



type BasketPageClientProps = {
  products: Product[];
};

export default function BasketPageClient({ products }: BasketPageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { slugs, count, isReady, removeProduct, clearBasket, replaceBasket } =
    useBasket();
  const {
    savedBaskets,
    isReady: savedBasketsReady,
    saveBasket,
    deleteBasket,
  } = useSavedBaskets();
  const [isPresentationOpen, setIsPresentationOpen] = useState(false);
  const [exporting, setExporting] = useState<ExportAction | null>(null);
  const [exportError, setExportError] = useState("");
  const [exportProgress, setExportProgress] = useState("");
  const [request, setRequest] = useState<ExportAction | null>(null);
  const [lastExport, setLastExport] = useState<{ key: string; name: string } | null>(null);
  const [activeBasketName, setActiveBasketName] = useState("Presentation Basket");
  const [savedBasketMessage, setSavedBasketMessage] = useState("");
  const presentationHistoryActive = useRef(false);
  const presentationHistoryClosing = useRef(false);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 140,
        tolerance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const productBySlug = useMemo(
    () => new Map(products.map((product) => [product.slug, product])),
    [products],
  );

  const selectedProducts = useMemo(
    () =>
      slugs
        .map((slug) => productBySlug.get(slug))
        .filter((product): product is Product => Boolean(product)),
    [productBySlug, slugs],
  );

  const sharedItemsParam = searchParams.get("items") ?? "";
  const sharedBasketSlugs = useMemo(
    () =>
      normalizeProductSlugs(sharedItemsParam.split(",").map((slug) => slug.trim())).filter(
        (slug) => slug && productBySlug.has(slug),
      ),
    [productBySlug, sharedItemsParam],
  );

  const selectionKey = slugs.join(",");
  const suggestedName = lastExport?.key === selectionKey ? lastExport.name
    : activeBasketName !== "Presentation Basket" && activeBasketName !== "Shared Basket" ? activeBasketName
    : selectedProducts.length === 1 ? selectedProducts[0].brandName : "Macron Visual Aids";

  const openPresentation = useCallback(() => {
    if (presentationHistoryActive.current) {
      return;
    }

    const currentState =
      window.history.state && typeof window.history.state === "object"
        ? window.history.state
        : {};

    window.history.pushState(
      { ...currentState, [PRESENTATION_HISTORY_KEY]: true },
      "",
      window.location.href,
    );
    presentationHistoryActive.current = true;
    presentationHistoryClosing.current = false;
    setIsPresentationOpen(true);
  }, []);

  const closePresentation = useCallback(() => {
    if (
      presentationHistoryActive.current &&
      window.history.state?.[PRESENTATION_HISTORY_KEY]
    ) {
      if (!presentationHistoryClosing.current) {
        presentationHistoryClosing.current = true;
        window.history.back();
      }
      return;
    }

    presentationHistoryActive.current = false;
    presentationHistoryClosing.current = false;
    setIsPresentationOpen(false);
  }, []);

  useEffect(() => {
    if (window.history.state?.[PRESENTATION_HISTORY_KEY]) {
      const nextState = { ...window.history.state };
      delete nextState[PRESENTATION_HISTORY_KEY];
      window.history.replaceState(nextState, "", window.location.href);
    }

    const handlePopState = (event: PopStateEvent) => {
      const isPresentationEntry = Boolean(
        event.state?.[PRESENTATION_HISTORY_KEY],
      );

      presentationHistoryClosing.current = false;

      if (isPresentationEntry) {
        presentationHistoryActive.current = true;
        setIsPresentationOpen(true);
        return;
      }

      if (presentationHistoryActive.current) {
        presentationHistoryActive.current = false;
        setIsPresentationOpen(false);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    const validSlugs = slugs.filter((slug) => productBySlug.has(slug));

    if (validSlugs.length !== slugs.length) {
      replaceBasket(validSlugs);
    }
  }, [isReady, productBySlug, replaceBasket, slugs]);

  useEffect(() => {
    if (selectedProducts.length === 0) {
      closePresentation();
      setRequest(null);
    }
  }, [closePresentation, selectedProducts.length]);

  useEffect(() => {
    if (!isReady || !savedBasketsReady) {
      return;
    }

    const hasSameOrder = (savedSlugs: string[]) =>
      savedSlugs.length === slugs.length &&
      savedSlugs.every((slug, index) => slug === slugs[index]);
    const matchingSavedBasket = Object.entries(savedBaskets).find(
      ([, savedSlugs]) => hasSameOrder(savedSlugs),
    )?.[0];

    setActiveBasketName((currentName) => {
      const activeSavedSlugs = Object.hasOwn(savedBaskets, currentName) ? savedBaskets[currentName] : null;
      if (activeSavedSlugs && !hasSameOrder(activeSavedSlugs)) {
        return matchingSavedBasket ?? "Presentation Basket";
      }

      if (currentName === "Presentation Basket" && matchingSavedBasket) {
        return matchingSavedBasket;
      }

      return currentName;
    });
  }, [isReady, savedBaskets, savedBasketsReady, slugs]);

  const orderedProductSlugs = selectedProducts.map((product) => product.slug);
  const isActionDisabled = selectedProducts.length === 0 || exporting !== null;

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = orderedProductSlugs.indexOf(String(active.id));
    const newIndex = orderedProductSlugs.indexOf(String(over.id));

    if (oldIndex < 0 || newIndex < 0) {
      return;
    }

    replaceBasket(arrayMove(orderedProductSlugs, oldIndex, newIndex));
  };

  const handleLoadSharedBasket = () => {
    replaceBasket(sharedBasketSlugs);
    setActiveBasketName("Shared Basket");
    setSavedBasketMessage(
      `Loaded shared basket with ${sharedBasketSlugs.length} products.`,
    );
    router.replace("/basket", { scroll: false });
  };

  const handleDismissSharedBasket = () => {
    router.replace("/basket", { scroll: false });
  };

  const handleLoadSavedBasket = (name: string, savedSlugs: string[]) => {
    const validSlugs = savedSlugs.filter((slug) => productBySlug.has(slug));
    replaceBasket(validSlugs);
    setActiveBasketName(name);
    setSavedBasketMessage(`Loaded “${name}” with ${validSlugs.length} products.`);
  };

  const handleDeleteSavedBasket = (name: string) => {
    if (!deleteBasket(name)) {
      setSavedBasketMessage("This browser could not delete the basket. Check its storage settings.");
      return;
    }
    if (activeBasketName === name) {
      setActiveBasketName("Presentation Basket");
    }
    setSavedBasketMessage(`Deleted saved basket “${name}”.`);
  };

  const handleClearBasket = () => {
    clearBasket();
    setActiveBasketName("Presentation Basket");
  };

  const handleExport = async (fileName: string, remember: boolean) => {
    const type = request;
    if (!type || selectedProducts.length === 0 || exporting) {
      return;
    }

    if (remember && Object.hasOwn(savedBaskets, fileName) &&
        savedBaskets[fileName].join(",") !== selectionKey &&
        !window.confirm(`Replace the saved selection “${fileName}”?`)) return;
    setRequest(null);
    setSavedBasketMessage("");
    setExporting(type);
    setExportError("");
    setExportProgress(`Preparing 1/${selectedProducts.length + 1}…`);

    try {
      const result = type === "ppt"
        ? await exportBasketAsPpt(selectedProducts, setExportProgress, fileName)
        : await exportBasketAsPdf(selectedProducts, setExportProgress, fileName,
          type === "pdf-share" ? "share" : "download");
      if (result === "cancelled") return;
      setLastExport({key: selectionKey, name: fileName});
      if (type === "pdf-share" && result === "downloaded") {
        setSavedBasketMessage("Sharing is unavailable here. The PDF has been downloaded.");
      }
      if (remember) {
        if (saveBasket(fileName, orderedProductSlugs)) {
          setActiveBasketName(fileName);
        } else {
          setExportError("The file was exported. This browser could not save the selection.");
        }
      }
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : "Export could not be created. Please try again.",
      );
    } finally {
      setExporting(null);
      setExportProgress("");
    }
  };

  return (
    <section className={styles.page}>
      <header className={mast.mast}>
        <div className={mast.contours} aria-hidden />
        <div className={`mc-boundary ${styles.banner}`}>
          <div className={styles.row}>
            <Link href="/doctor-presentation"><ArrowLeft size={17} aria-hidden />Visual aids</Link>
          </div>
          <div className={styles.title}>
            <h1>Presentation <em>basket</em></h1>
          </div>
        </div>
      </header>
      <div className={`mc-boundary ${styles.content} ${styles.basket}`}>
        {sharedItemsParam && sharedBasketSlugs.length > 0 ? (
          <section className="mb-6 rounded-3xl border border-line bg-paper p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Load shared basket ({sharedBasketSlugs.length}{" "}
                  {sharedBasketSlugs.length === 1 ? "product" : "products"})?
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate">
                  This replaces the products currently in your presentation basket.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleLoadSharedBasket}
                  className="primary-button min-h-10 px-4"
                >
                  Load shared basket
                </button>
                <button
                  type="button"
                  onClick={handleDismissSharedBasket}
                  className="secondary-button min-h-10 px-4"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {savedBasketMessage && <p role="status" className={ui.message}>{savedBasketMessage}</p>}
        {!isReady ? (
          <div className="surface-card p-8 text-center" role="status" aria-live="polite">
            <p className="font-semibold text-slate">Loading presentation basket…</p>
          </div>
        ) : selectedProducts.length > 0 ? (
          <>
            <section className={ui.toolbar} aria-label="Presentation controls">
              <div className={ui.summary}>
                <h2>{selectedProducts.length} {selectedProducts.length === 1 ? "slide" : "slides"} selected</h2>
                <button type="button" onClick={handleClearBasket} disabled={!count || !!exporting}>
                  <Trash2 size={16} aria-hidden />Clear basket
                </button>
              </div>
              <div className={ui.buttons}>
                <button type="button" onClick={openPresentation} aria-label="Start presentation" disabled={isActionDisabled}>
                  <Play size={17} aria-hidden /><span className={ui.long}>Start presentation</span><span className={ui.short} aria-hidden>Present</span>
                </button>
                {(["pdf-share", "pdf-download", "ppt"] as const).map(action => {
                  const Icon = action === "pdf-share" ? Share2 : action === "ppt" ? Presentation : Download;
                  return (
                    <button key={action} type="button" onClick={() => setRequest(action)}
                      disabled={isActionDisabled} aria-label={exportLabels[action]} aria-haspopup="dialog">
                      <Icon size={17} aria-hidden />{action === "ppt" ? <><span className={ui.long}>Export PowerPoint</span><span className={ui.short} aria-hidden>Export PPT</span></> : exportLabels[action]}
                    </button>
                  );
                })}
              </div>
              {exportError && <p role="alert" className={ui.error}>{exportError}</p>}
              {exportProgress && <p role="status" aria-live="polite">{exportProgress}</p>}
            </section>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={orderedProductSlugs}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3">
                  {selectedProducts.map((product) => (
                    <SortableBasketCard
                      key={product.slug}
                      product={product}
                      onRemove={removeProduct}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </>
        ) : (
          <div className="surface-card p-8 text-center">
            <p className="text-xl font-semibold text-ink">
              Your presentation basket is empty.
            </p>
            <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-slate">
              Choose slides to create a presentation.
            </p>
            <Link href="/doctor-presentation" className="primary-button mt-5">
              Browse visual aids
            </Link>
          </div>
        )}
          {savedBasketsReady && Object.keys(savedBaskets).length > 0 ? (
            <details className={ui.saved}>
              <summary>Saved presentations ({Object.keys(savedBaskets).length})</summary>
              <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(savedBaskets)
                .sort(([first], [second]) => first.localeCompare(second))
                .map(([name, savedSlugs]) => (
                  <div
                    key={name}
                    className="inline-flex items-center overflow-hidden rounded-full border border-blue/20 bg-porcelain text-sm font-bold text-blue"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadSavedBasket(name, savedSlugs)}
                      aria-pressed={activeBasketName === name}
                      className="inline-flex min-h-10 items-center gap-2 px-3 transition hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-blue/60"
                    >
                      <FolderOpen className="h-4 w-4" aria-hidden="true" />
                      {name} · {savedSlugs.length}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedBasket(name)}
                      aria-label={`Delete saved basket ${name}`}
                      className="inline-flex min-h-10 w-10 items-center justify-center border-l border-blue/15 text-slate transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </details>
          ) : null}
      </div>
      {request && (
        <ExportNameDialog action={request} suggestion={suggestedName}
          onConfirm={handleExport} onCancel={() => setRequest(null)} />
      )}
      {isPresentationOpen ? (
        <PresentationViewer
          products={selectedProducts}
          onClose={closePresentation}
        />
      ) : null}
    </section>
  );
}

function SortableBasketCard({
  product,
  onRemove,
}: {
  product: Product;
  onRemove: (slug: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: product.slug });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`${ui.slide} ${
        isDragging
          ? "border-blue/50 shadow-premium"
          : "border-line"
      }`}
    >
      <button
        type="button"
        aria-label={`Drag ${product.brandName} to reorder`}
        className="icon-button touch-none sm:self-center"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className={ui.thumbnail}>
        <Image
          src={thumbnailUrl(product, true)}
          alt={getProductImageAlt(product)}
          fill
          sizes="240px"
          className="object-contain"
        />
      </div>

      <div className={ui.description}>
        <span>{product.dosageForm}</span>
        <h2>{product.brandName}</h2>
        <p>{product.composition}</p>
      </div>
      <button
        type="button"
        onClick={() => onRemove(product.slug)}
        className={ui.remove} aria-label={`Remove ${product.brandName} ${product.dosageForm}`}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        <span>Remove</span>
      </button>
    </article>
  );
}