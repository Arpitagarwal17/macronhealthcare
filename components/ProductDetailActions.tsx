"use client";

import WhatsAppIcon from "./WhatsAppIcon";
import { Download, ShoppingBasket, Trash2 } from "lucide-react";
import { useState, type MouseEvent } from "react";
import {
  fetchAndDeliverFile,
  isNativeApp,
} from "@/components/fileDelivery";
import { useBasket } from "@/components/useBasket";
import { useEnquiry } from "./WebsiteSettings";
import type { Product } from "@/data/products";

export default function ProductDetailActions({
  product,
  showBasketAction = true,
  imageKind,
}: {
  product: Product;
  showBasketAction?: boolean;
  imageKind: "product image" | "visual aid";
}) {
  const { addProduct, hasProduct, removeProduct } = useBasket(showBasketAction);
  const isInBasket = hasProduct(product.slug);
  const enquiryLink = useEnquiry(product.brandName);
  const imageSrc =
    imageKind === "product image"
      ? product.productImages?.[0]?.src
      : product.visualAidImage;
  const imageFileName = imageSrc?.split("/").pop() || `${product.slug}.jpg`;
  const downloadLabel =
    imageKind === "product image"
      ? "Download product image"
      : "Download visual aid";
  const [downloadError, setDownloadError] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  const handleImageDownload = async (
    event: MouseEvent<HTMLAnchorElement>,
  ) => {
    if (!isNativeApp()) {
      return;
    }

    event.preventDefault();

    if (isDownloading || !imageSrc) {
      return;
    }

    setIsDownloading(true);
    setDownloadError("");

    try {
      await fetchAndDeliverFile(imageSrc, imageFileName, {
        shareTitle: `${product.brandName} ${imageKind}`,
      });
    } catch (error) {
      setDownloadError(
        error instanceof Error
          ? error.message
          : `The ${imageKind} could not be downloaded. Please try again.`,
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="grid gap-3">
      {showBasketAction ? (
        <button
          type="button"
          onClick={() =>
            isInBasket ? removeProduct(product.slug) : addProduct(product.slug)
          }
          aria-pressed={isInBasket}
          className={
            isInBasket
              ? "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-red-200 bg-red-50 px-5 text-sm font-bold text-red-700 shadow-soft transition hover:border-red-300 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-600"
              : "primary-button"
          }
        >
          {isInBasket ? (
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ShoppingBasket className="h-4 w-4" aria-hidden="true" />
          )}
          {isInBasket ? "Remove from basket" : "Add to basket"}
        </button>
      ) : null}
      {imageSrc && !product.hidden?.download ? (
        <a
          href={imageSrc}
          download={imageFileName}
          onClick={handleImageDownload}
          aria-busy={isDownloading}
          className="secondary-button"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {isDownloading ? `Preparing ${imageKind}...` : downloadLabel}
        </a>
      ) : null}
      {!showBasketAction && !product.hidden?.enquiry ? (
        <a
          href={enquiryLink}
          target="_blank"
          rel="noopener noreferrer"
          className="whatsapp-button"
          aria-label={`Enquire on WhatsApp about ${product.brandName}`}
        >
          <WhatsAppIcon size={19} />
          Enquire on WhatsApp
        </a>
      ) : null}
      {downloadError ? (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {downloadError}
        </p>
      ) : null}
    </div>
  );
}
