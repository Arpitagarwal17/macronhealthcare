import type { Product } from "@/data/products";
import { company } from "@/data/company";
import { deliverBlob } from "@/components/fileDelivery";

const COVER_IMAGE_PATH = "/visual-aids/visual-aid-cover-2026.jpg";
const PDF_WIDTH = 1920;
const PDF_HEIGHT = 1080;
const PPT_WIDTH = 13.333;
const PPT_HEIGHT = 7.5;

type ExportImage = {
  dataUrl: string;
  format: "JPEG" | "PNG";
  width: number;
  height: number;
};

type ImageBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ExportProgressCallback = (message: string) => void;
export type PdfDeliveryMode = "share" | "download";

// The dialog supplies the base name. Add the correct file extension only once.
export function exportName(input: string) {
  const name = input.trim()
    .replace(/(?:\.(?:pdf|pptx?))+$/i, "")
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, "-")
    .replace(/^[. ]+|[. ]+$/g, "")
    .trim();
  if (!name || /^[-. ]+$/.test(name) || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) return "";
  return name;
}

function resolveAssetUrl(src: string) {
  return new URL(src, window.location.origin).toString();
}

function getImageFormat(contentType: string): ExportImage["format"] {
  return contentType.toLowerCase().includes("png") ? "PNG" : "JPEG";
}

function readBlobAsDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Image could not be converted for export."));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("Image load failed."));
    reader.readAsDataURL(blob);
  });
}

async function getImageDimensions(dataUrl: string, src: string) {
  const image = new Image();
  const imageLoaded = new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error(`Unable to load image: ${src}`));
  });

  image.src = dataUrl;
  await imageLoaded;

  if (image.decode) {
    await image.decode().catch(() => undefined);
  }

  return {
    width: image.naturalWidth,
    height: image.naturalHeight,
  };
}

function getContainedImageBounds(
  image: ExportImage,
  targetWidth: number,
  targetHeight: number,
): ImageBounds {
  const scale = Math.min(targetWidth / image.width, targetHeight / image.height);
  const width = image.width * scale;
  const height = image.height * scale;

  return {
    x: (targetWidth - width) / 2,
    y: (targetHeight - height) / 2,
    width,
    height,
  };
}

export async function loadImageAsDataUrl(src: string): Promise<ExportImage> {
  const response = await fetch(resolveAssetUrl(src));

  if (!response.ok) {
    throw new Error(`Unable to load image: ${src}`);
  }

  const blob = await response.blob();
  const dataUrl = await readBlobAsDataUrl(blob);
  const dimensions = await getImageDimensions(dataUrl, src);

  return {
    dataUrl,
    format: getImageFormat(blob.type),
    ...dimensions,
  };
}

async function loadExportImages(
  products: Product[],
  onProgress?: ExportProgressCallback,
) {
  const sources = [
    { src: COVER_IMAGE_PATH, label: "visual aid cover" },
    ...products.map((product) => ({
      src: product.visualAidImage,
      label: product.brandName,
    })),
  ];
  const images: ExportImage[] = [];

  for (const [index, source] of sources.entries()) {
    onProgress?.(`Preparing ${index + 1}/${sources.length}…`);

    try {
      images.push(await loadImageAsDataUrl(source.src));
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : "The image could not be loaded.";
      throw new Error(`Unable to prepare ${source.label}: ${reason}`);
    }
  }

  return images;
}

export async function exportBasketAsPdf(
  products: Product[],
  onProgress?: ExportProgressCallback,
  fileName = "Macron Visual Aids",
  deliveryMode: PdfDeliveryMode = "download",
) {
  const [{ jsPDF }, images] = await Promise.all([
    import("jspdf"),
    loadExportImages(products, onProgress),
  ]);
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "px",
    format: [PDF_WIDTH, PDF_HEIGHT],
    compress: true,
  });

  pdf.setProperties({ title: fileName, author: company.displayName });
  images.forEach((image, index) => {
    if (index > 0) {
      pdf.addPage([PDF_WIDTH, PDF_HEIGHT], "landscape");
    }

    const bounds = getContainedImageBounds(image, PDF_WIDTH, PDF_HEIGHT);

    pdf.addImage(
      image.dataUrl,
      image.format,
      bounds.x,
      bounds.y,
      bounds.width,
      bounds.height,
      undefined,
      "FAST",
    );
  });

  return deliverBlob(pdf.output("blob"), `${fileName}.pdf`, {
    preferWebShare: deliveryMode === "share",
    shareTitle: fileName,
  });
}

export async function exportBasketAsPpt(
  products: Product[],
  onProgress?: ExportProgressCallback,
  fileName = "Macron Visual Aids",
) {
  const [{ default: PptxGenJS }, images] = await Promise.all([
    import("pptxgenjs"),
    loadExportImages(products, onProgress),
  ]);
  const pptx = new PptxGenJS();

  pptx.layout = "LAYOUT_WIDE";
  pptx.author = company.displayName;
  pptx.subject = "Macron Health Care visual aid presentation";
  pptx.title = fileName;
  pptx.company = company.displayName;

  images.forEach((image, index) => {
    const slide = pptx.addSlide();
    const bounds = getContainedImageBounds(image, PPT_WIDTH, PPT_HEIGHT);

    slide.background = { color: "FFFFFF" };
    slide.addImage({
      data: image.dataUrl,
      x: bounds.x,
      y: bounds.y,
      w: bounds.width,
      h: bounds.height,
      altText: index === 0 ? "Visual Aid Cover" : products[index - 1]?.brandName,
    });
  });

  const pptBlob = await pptx.write({
    outputType: "blob",
    compression: true,
  });

  return deliverBlob(
    pptBlob as Blob,
    `${fileName}.pptx`,
    {
      preferWebShare: false,
      shareTitle: fileName,
    },
  );
}