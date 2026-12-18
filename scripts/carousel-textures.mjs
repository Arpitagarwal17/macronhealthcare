// Make web-sized textures only for the home carousel. The individual 3D product
// pages continue to use the high-resolution artwork under public/packs.
import {mkdir, readFile, copyFile} from "node:fs/promises";
import {basename, join} from "node:path";
import sharp from "sharp";

const directory = "public/care/maps";
const sources = new Set();
for (const name of ["hepta", "lycron"]) {
  const model = JSON.parse(await readFile(`public/care/${name}.json`, "utf8"));
  for (const {url} of model.images) {
    if (url.startsWith("/packs/") && url.endsWith(".webp")) sources.add(url);
  }
}
for (const side of ["base", "lid", "front", "side", "label"]) {
  sources.add(`/packs/oil/macron-oil-${side}.webp`);
}

await mkdir(directory, {recursive: true});
for (const url of sources) {
  const name = basename(url);
  const src = join("public", url);
  const dst = join(directory, name);
  // The stage renderer caps its drawing area at 1920px wide. Save the most
  // detail for printed faces, which cover more screen space than lids or caps.
  const edge = /cap|lid|base/.test(name) ? 512 : /front|label|back/.test(name) ? 1152 : 900;
  const image = sharp(src);
  const {width, height} = await image.metadata();
  if (Math.max(width, height) <= edge) {
    await copyFile(src, dst);
  } else {
    await image.resize({width: edge, height: edge, fit: "inside", withoutEnlargement: true})
      .webp({quality: 93, effort: 5}).toFile(dst);
  }
}
// A 6 × 6 sheet of the same model at ten-degree intervals is enough for
// immediate interaction if the main renderer is late on a cold connection.
for (const index of [0, 1, 2]) {
  await sharp(`public/care/turn${index}.webp`)
    .resize(6 * 216, 6 * 216)
    .webp({quality: 80, effort: 5})
    .toFile(`public/care/quick-turn${index}.webp`);
}
console.log(`Prepared ${sources.size} carousel textures in ${directory}`);
