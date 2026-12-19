import variants from "@/data/homeImages.json";

// Only built-in images have variants. CMS uploads and substitutions keep
// their own URLs and never inherit the fallback product's artwork.
export function homeSrcSet(src: string) {
  const widths = (variants as Record<string, number[]>)[src];
  const product = src.startsWith("/catalog/photos/");
  return widths?.map((width, i) => {
    const url = product ? src.replace(/\.webp$/, `-${width}.avif`)
      : i === widths.length - 1 ? src : src.replace(/\.webp$/, `-${width}.webp`);
    return `${url} ${width}w`;
  }).join(", ");
}
