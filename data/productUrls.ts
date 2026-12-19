// Preserve the original catalogue IDs for saved presentations and card anchors.
const aliases = new Map<string, string>([
  ["ferronica-syrup", "ferronica-xt"],
  ["ferronica-drop", "ferronica-drops"],
  ["lycron-cap", "lycron-capsules"],
  ["macron-oil-60-ml", "macron-oil"],
  ["macroncal-drop", "macroncal-drops"],
  ["molly-forte-tablet", "molly-forte-tablets"],
  ["myflez", "myflez-6"],
  ["ppday", "pp-day"],
]);

export function productSlug(id: string): string {
  return aliases.get(id) ?? id;
}

export function thumbnailUrl(id: string | import("./products").Product, visualAid: boolean): string {
  if (typeof id !== "string") {
    const src = visualAid ? id.visualAidImage : id.productImages?.[0]?.src;
    if (src?.startsWith("/media/")) return src.replace(/\.jpg$/,".webp");
  }
  const slug = productSlug(typeof id === "string" ? id : id.slug);
  return visualAid ? `/catalog/aids/${slug}-visual-aid.webp` : `/catalog/photos/${slug}.webp`;
}

// Only the checked-in library has these widths. Uploaded images have their
// own thumbnail, which must always take precedence over catalogue artwork.
export function thumbnailSet(src: string): string | undefined {
  if (!src.startsWith("/catalog/")) return;
  const widths = src.startsWith("/catalog/aids/") ? [160, 288, 480] : [480];
  return [...widths.map(width => src.replace(/\.webp$/, "-" + width + ".webp") + " " + width + "w"),
    src + " 800w"].join(", ");
}
