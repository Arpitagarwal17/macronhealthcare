// Build light list thumbnails. Zoom, presentation exports and downloads retain the originals.
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';
import sharp from 'sharp';

const data = await readFile('data/products.ts', 'utf8');
const source = ts.transpileModule(data, {compilerOptions: {module: ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText;
const {products} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const jobs = [];
const newSizesOnly = process.argv.includes("--responsive-only");
for(const [kind,getSrc] of [['aids',p=>p.visualAidImage],['photos',p=>p.productImages?.[0]?.src]]) {
  const folder = path.join('public','catalog',kind);
  await mkdir(folder,{ recursive:true });
  for(const product of products) {
    const src = getSrc(product);
    if(!src) continue;
    const sizes = kind === "aids" ? [160,288,480,800] : [480,800];
    for (const width of sizes) {
      if (newSizesOnly && width === 800) continue;
      if (process.argv.includes("--deck-only") && width !== 288) continue;
      const suffix = width === 800 ? "" : "-" + width;
      jobs.push(()=>sharp(path.join("public",src)).rotate().resize({width,withoutEnlargement:true})
        .webp({quality:width === 800 ? 87 : 90,smartSubsample:true})
        .toFile(path.join(folder,path.parse(src).name+suffix+'.webp')));
    }
  }
}
for(let i=0; i<jobs.length; i+=4) await Promise.all(jobs.slice(i,i+4).map(job=>job()));
console.log(jobs.length,'catalogue thumbnails ready');
