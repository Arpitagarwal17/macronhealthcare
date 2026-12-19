// Regenerate the static responsive candidates when a built-in photo changes.
// Never transcode a thumbnail into a smaller product image.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

// Match the portrait hero's object-position of 88.5%. Keep more vertical
// resolution than the 745px WebP used on phones, without sending hidden edges.
const full = sharp("public/care/family-2560.webp");
const {width, height} = await full.metadata();
const windowWidth = Math.round(height * 840 / 745);
await full.extract({left: Math.round((width - windowWidth) * 0.885), top: 0, width: windowWidth, height})
  .resize({width: 960, withoutEnlargement: true})
  .avif({quality: 72, chromaSubsampling: "4:4:4", effort: 6})
  .toFile("public/care/family-portrait.avif");

const sizes = JSON.parse(await readFile("data/homeImages.json", "utf8"));
for (const [src, widths] of Object.entries(sizes)) {
  const product = src.startsWith("/catalog/photos/");
  const original = product ? src.replace("/catalog/photos/", "/product-photos/").replace(/\.webp$/, ".jpg") : src;
  const image = sharp(join("public", original)).rotate();
  for (const width of product ? widths : widths.slice(0, -1)) {
    // This size is already supplied in the story artwork.
    if (src === "/stories/doctor-visit.webp" && width === 720) continue;
    const dest = join("public", src.replace(/\.webp$/, `-${width}.${product ? "avif" : "webp"}`));
    const resized = image.clone().resize({width, withoutEnlargement: true});
    // Full chroma resolution keeps small coloured label text legible.
    if (product) await resized.avif({quality: 72, chromaSubsampling: "4:4:4", effort: 5}).toFile(dest);
    else await resized.webp({quality: 91, smartSubsample: true, effort: 5}).toFile(dest);
  }
}
