#!/usr/bin/env node
/**
 * Audit the actual prerendered pages after `npm run build`, or a running site.
 *
 * node scripts/check-product-seo.mjs
 * node scripts/check-product-seo.mjs --mode release --report ../care-studio/audit-release.json
 *
 * Optional --published-photos FILE supplies a reviewed JSON mapping from product
 * path to an admin-uploaded /media/...jpg path. Validate those photos against
 * the live bytes before comparing HTML, social cards, schema and sitemap.
 *
 * This checks discoverability and faithful product information. It does not
 * predict rankings or claim eligibility for shopping/product rich results.
 */
import { readFile, stat, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const options = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  const key = process.argv[index];
  const value = process.argv[index + 1];
  if (!["--base-url", "--report", "--mode", "--published-photos"].includes(key) || !value) {
    throw new Error("Usage: node scripts/check-product-seo.mjs [--mode preview|release] [--base-url URL] [--report PATH] [--published-photos FILE]");
  }
  options.set(key, value);
}
const mode = options.get("--mode") || "preview";
if (!["preview","release"].includes(mode)) throw Error("Invalid mode");
const isRelease = mode === "release";
const output = path.join(root, isRelease ? "release" : "out");
const baseUrl = options.get("--base-url");
const canonicalOrigin = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.macronhealthcare.com").replace(/\/$/, "");
const source = await readFile(path.join(root, "data/products.ts"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { products } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const packLabels = JSON.parse(await readFile(path.join(root, "content/pack-labels.json"), "utf8"));
const approved = JSON.parse(await readFile(path.join(root, "content/defaults.json"), "utf8")).products;
const brandGroup = name => name.match(/^macron[- ]\w+|^[^- ]+/i)?.[0].toLowerCase();

const { outputText: urls } = ts.transpileModule(await readFile(path.join(root, "data/productUrls.ts"), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { productSlug } = await import("data:text/javascript;base64," + Buffer.from(urls).toString("base64"));
const published = new Set();
if (options.has("--published-photos")) {
  if (!baseUrl) throw Error("Published photos require --base-url");
  const overrides = JSON.parse(await readFile(options.get("--published-photos"),"utf8"));
  const {default:sharp} = await import("sharp");
  for (const [slug, src] of Object.entries(overrides)) {
    const product = products.find(p => productSlug(p.slug) === slug);
    if (!product || typeof src !== "string" || !/^\/media\/[a-f0-9]{32}\/[a-z0-9-]+\.jpg$/.test(src)
        || !src.endsWith("/"+slug+".jpg")) throw Error("Invalid published photo for "+slug);
    const res = await fetch(new URL(src,baseUrl), {redirect:"error"});
    if (!res.ok || !res.headers.get("content-type")?.includes("image/jpeg")) throw Error("Missing JPEG "+src);
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    if (meta.format!=="jpeg" || !meta.width || !meta.height) throw Error("Invalid image "+src);
    product.productImages = [{src,width:meta.width,height:meta.height}];
    published.add(src);
  }
}
const failures = [];
let assertions = 0;
let visualAidPagesAudited = 0;
const records = [];
function check(condition, route, message) {
  assertions += 1;
  if (!condition) failures.push({ route, message });
}
const normalise = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
const brandKey = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
function decode(value = "") {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
    if (entity[0] === "#") {
      const hex = entity[1].toLowerCase() === "x";
      return String.fromCodePoint(Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10));
    }
    return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[entity.toLowerCase()] ?? match;
  });
}
function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)]
    .map((match) => [match[1].toLowerCase(), decode(match[2] ?? match[3] ?? match[4])]));
}
function textOnly(html) {
  return normalise(decode(html
    .replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")));
}
function parseHtml(html, route) {
  const withoutScripts = html.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ");
  const metas = [...withoutScripts.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => attributes(tag));
  const links = [...withoutScripts.matchAll(/<link\b[^>]*>/gi)].map(([tag]) => attributes(tag));
  const titles = [...withoutScripts.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((match) => textOnly(match[1]));
  const json = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter((match) => attributes(match[1]).type === "application/ld+json")
    .flatMap((match) => {
      try { return [JSON.parse(match[2])]; }
      catch (error) { check(false, route, `Invalid JSON-LD: ${error.message}`); return []; }
    });
  const nodes = [];
  function collect(value) {
    if (!value || typeof value !== "object") return;
    if (value["@type"]) nodes.push(value);
    Object.values(value).forEach((child) => {
      if (Array.isArray(child)) child.forEach(collect);
      else if (child && typeof child === "object") collect(child);
    });
  }
  json.forEach(collect);
  return {
    titles,
    title: titles[0] ?? "",
    meta: (key) => metas.filter((item) => item.name === key || item.property === key).map((item) => item.content ?? ""),
    canonicals: links.filter((item) => item.rel === "canonical").map((item) => item.href),
    h1s: [...withoutScripts.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) => textOnly(match[1])),
    text: textOnly(withoutScripts),
    cardIds: [...withoutScripts.matchAll(/<article\b[^>]*>/gi)].map(([tag]) => attributes(tag).id).filter(id => id?.startsWith("product-")),
    anchors: [...withoutScripts.matchAll(/<a\b[^>]*>/gi)].map(([tag]) => attributes(tag).href).filter(Boolean),
    images: [...withoutScripts.matchAll(/<img\b[^>]*>/gi)].map(([tag]) => attributes(tag)),
    nodes,
  };
}
const hasType = (node, type) => [node?.["@type"]].flat().includes(type);
const ref = (value) => typeof value === "string" ? value : value?.["@id"];
const asArray = (value) => value === undefined ? [] : [value].flat();
const absolute = (route) => new URL(route, `${canonicalOrigin}/`).href;
const hrefPath = (href) => new URL(href, `${canonicalOrigin}/`).pathname.replace(/\/$/, "");

async function getPage(route) {
  if (baseUrl) {
    const response = await fetch(new URL(route, baseUrl), {
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
      headers: { "User-Agent": "Macron-SEO-Verification/1.0" },
    });
    check(response.status === 200, route, `HTTP ${response.status}; expected a direct 200 response`);
    if (isRelease) check(!/\b(noindex|none)\b/i.test(response.headers.get("x-robots-tag") ?? ""), route, "HTTP X-Robots-Tag blocks indexing");
    if (route !== "/sitemap.xml" && route !== "/robots.txt") {
      check(/text\/html/i.test(response.headers.get("content-type") ?? ""), route, "Response is not HTML");
    }
    return response.text();
  }
  const filename = route === "/" ? "index.html"
    : /\.(xml|txt)$/.test(route) ? route.slice(1) : `${route.slice(1)}.html`;
  return readFile(path.join(output,filename), "utf8");
}

function auditBasics(page, route, canonical) {
  check(page.titles.length === 1, route, "Expected one document title");
  check(page.meta("description").length === 1, route, "Expected one meta description");
  check(page.canonicals.length === 1 && page.canonicals[0] === canonical, route, `Canonical must be ${canonical}`);
  const rules = page.meta("robots").concat(page.meta("googlebot"));
  check(rules.length > 0 && rules.every(rule => /\b(noindex|none)\b/i.test(rule) === !isRelease), route, "Unexpected indexing policy in " + mode);
  check(page.meta("googlebot").some(rule => rule.includes("max-image-preview:large")), route, "Large image previews missing");
  check(page.anchors.every(href => !href.includes("returnTo=")), route, "Unnecessary query on static product link");
  for (const node of page.nodes) {
    check(!hasType(node,"Product") && !hasType(node,"Offer"), route, "Sales or product snippet markup on an informational page");
    for (const invented of ["offers", "review", "aggregateRating", "manufacturer", "gtin", "gtin8", "gtin12", "gtin13", "gtin14"]) {
      check(!(invented in node), route, `Unverified ${invented} field is present in JSON-LD`);
    }
  }
}

async function auditProduct(product) {
  const route = `/product-portfolio/${productSlug(product.slug)}`;
  const url = absolute(route);
  try {
    const page = parseHtml(await getPage(route), route);
    auditBasics(page, route, url);
    const description = page.meta("description")[0] ?? "";
    check(page.title.includes(product.brandName), route, "Title omits the product brand");
    check(/Macron Health\s*Care/i.test(page.title), route, "Title omits Macron Health Care");
    check(description.includes(product.brandName), route, "Description omits the product brand");
    check(page.meta("og:site_name")[0] === "Macron Health Care", route, "Incorrect site name");
    check(!/\.\.\.|…/.test(description), route, "Description contains an artificially truncated fragment");
    check(page.h1s.length === 1 && page.h1s[0].includes(product.brandName), route, "Expected one visible H1 identifying this product");
    check(page.text.includes(product.dosageForm), route, "Dosage form is missing from server-rendered content");
    const publishedArea = approved.find(p => p.slug === product.slug)?.area;
    if (publishedArea) check(page.text.includes(publishedArea), route, "Missing published therapeutic area");
    const unit = product.dosageForm.match(/\b(tablet|capsule)s?$/i)?.[1].toLowerCase();
    if (unit) check(page.text.includes("Per " + unit), route, "Missing composition unit");
    for (const other of products) {
      if (other.slug === product.slug || brandGroup(other.brandName) !== brandGroup(product.brandName)) continue;
      check(page.anchors.includes("/product-portfolio/" + productSlug(other.slug)), route, "Missing link to " + other.brandName);
    }
    for (const ingredient of product.composition.split(/\s+\+\s+/)) {
      check(page.text.includes(normalise(ingredient)), route, `Composition ingredient missing from rendered text: ${ingredient}`);
    }
    check(page.text.includes("Macron Health Care") && /marketed by/i.test(page.text), route, "The product's marketer is not visibly identified");

    const entities = page.nodes.filter((node) => hasType(node, "WebPageElement") && node["@id"] === url + "#product");
    check(entities.length === 1, route, "Expected a single information sheet for the canonical product URL");
    const entity = entities[0] ?? {};
    check(String(entity.name ?? "").includes(product.brandName), route, "Structured product name does not match the brand");
    check(String(entity.name ?? "").includes(product.dosageForm),route,"Structured dosage form is missing");
    check(entity.description===description && entity.hasPart?.["@id"]===url+"#composition",route,"Product summary or composition link differs");
    check(description.length<=105 && /\.$/.test(description) && !/(?:94140|@gmail|Jaipur Depot|Operational Address)/i.test(description),route,"Use a short, complete, product-specific description");
    check(page.title.length<=52 && !/…|\.\.\./.test(page.title),route,"Long or clipped title");
    if (["vtrocef-250","vtrocef-500","drt","drt-plus"].includes(product.slug)) {
      const pair={"vtrocef-250":"vtrocef-500","vtrocef-500":"vtrocef-250",drt:"drt-plus","drt-plus":"drt"}[product.slug];
      check(page.anchors.some(h=>hrefPath(h)==="/product-portfolio/"+pair),route,"Missing link to the other formulation");
    }
    check(entity["@id"] === url + "#product" && entity.mainEntityOfPage?.["@id"] === url + "#webpage", route, "Missing product reference");
    const webPage = page.nodes.find((node) => hasType(node, "WebPage") && node.url === url);
    check(Boolean(webPage), route, "Missing canonical WebPage entity");
    check(webPage?.description===description && webPage?.name===page.title,route,"Page metadata mismatch");
    check(Boolean(entity["@id"]) && asArray(webPage?.mainEntity).some((item) => ref(item) === entity["@id"]), route, "WebPage is not linked to its informational product entity");
    const compositionParts = asArray(webPage?.hasPart).map((part) =>
      hasType(part, "WebPageElement") ? part : page.nodes.find((node) => node["@id"] === ref(part) && hasType(node, "WebPageElement")),
    ).filter(Boolean);
    check(compositionParts.some((part) => /^composition$/i.test(part.name ?? "") && part.text === product.composition), route, "WebPage composition text differs from approved source data");
    const organization = page.nodes.find((node) => hasType(node, "Organization") && node["@id"] === ref(webPage?.publisher));
    check(Boolean(organization) && /Macron Health\s*Care/i.test(organization.name ?? ""), route, "WebPage publisher is not linked to the Macron organization");
    const breadcrumb = page.nodes.find((node) => hasType(node, "BreadcrumbList") && asArray(node.itemListElement).some((item) => ref(item.item) === url || item.item === url));
    check(Boolean(breadcrumb), route, "Missing breadcrumb to the canonical product page");

    const imageUrls = asArray(entity.image).map((item) => typeof item === "string" ? item : item?.url ?? item?.contentUrl);
    for (const photo of product.productImages ?? []) {
      const photoUrl = absolute(photo.src);
      check(imageUrls.includes(photoUrl), route, `Structured data omits supplied product photo ${photo.src}`);
      check(page.meta("og:image").includes(photoUrl), route, `Social metadata omits supplied product photo ${photo.src}`);
      const exists = published.has(photo.src) || await stat(path.join(root, "public", photo.src)).then((item) => item.isFile()).catch(() => false);
      check(exists, route, `Product photo file does not exist: ${photo.src}`);
    }
    if (product.productImages?.length) {
      const alt = product.brandName + " " + packLabels[product.slug] + " by Macron Health Care";
      check(packLabels[product.slug] && page.images.some(i => i.src === product.productImages[0].src && i.alt === alt), route, "Pack image label differs from the reviewed label");
      check(page.meta("og:image:alt")[0] === alt && page.meta("twitter:image:alt")[0] === alt,
        route, "Social image labels differ from the pack");
    }
    check(page.meta("og:url")[0] === url, route, "Open Graph URL differs from the canonical product URL");
    check(page.anchors.some((href) => hrefPath(href) === `/doctor-presentation/${productSlug(product.slug)}`), route, "Missing crawlable link to the product visual aid");
    records.push({ slug: productSlug(product.slug), image: product.productImages?.[0]?.src ?? null, visualAid: product.visualAidImage, dosageForm: product.dosageForm, composition: product.composition, brandName: product.brandName, title: page.title, description, canonical: page.canonicals[0], imageCount: imageUrls.length });

    const visualRoute = `/doctor-presentation/${productSlug(product.slug)}`;
    const visualPage = parseHtml(await getPage(visualRoute), visualRoute);
    visualAidPagesAudited += 1;
    auditBasics(visualPage, visualRoute, url);
    const slug = productSlug(product.slug);
    const photo = product.productImages?.[0];
    check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.replaceAll("-","").startsWith(brandKey(product.brandName)), route, "Product slug does not match brand");
    if (photo) check(published.has(photo.src) || photo.src === "/product-photos/" + slug + ".jpg", route, "Product photo filename");
    check(product.visualAidImage === "/visual-aids/" + slug + "-visual-aid.jpg", route, "Visual aid filename");
    check(imageUrls[0] === absolute(photo?.src ?? product.visualAidImage), route, "Incorrect product image");
    check(page.images.some(image => image.src === product.visualAidImage), route, "Visual aid missing from product page");
    check(!visualPage.nodes.some(n => hasType(n,"Product")), visualRoute, "Duplicate product markup");
    for (const [document,subroute,pic] of [[page,route,photo],[visualPage,visualRoute,null]]) {
      const img = pic?.src ?? product.visualAidImage;
      const full = absolute(img);
      const pageEntity = document.nodes.find(n => hasType(n,"WebPage"));
      const node = document.nodes.find(n => hasType(n,"ImageObject") && n["@id"] === ref(pageEntity?.primaryImageOfPage));
      for (const prefix of ["og","twitter"]) {
        check(document.meta(prefix+":title")[0]===document.title, subroute, "Incorrect "+prefix+" title");
        check(document.meta(prefix+":description")[0]===document.meta("description")[0], subroute, "Incorrect "+prefix+" description");
      }
      check(document.meta("og:url")[0] === absolute(subroute),subroute,"Incorrect og:url");
      check(document.meta("og:image")[0] === full && document.meta("twitter:image")[0] === full, subroute, "Wrong shared image");
      check(document.meta("og:image:alt")[0]?.includes(product.brandName) && document.meta("twitter:image:alt")[0]?.includes(product.brandName), subroute, "Missing social alt");
      check(document.anchors.includes(img), subroute, "Missing direct media download");
      check(document.images.some(i => i.src === img && i.alt.includes(product.brandName)), subroute, "Primary image alt or URL mismatch");
      check(node?.contentUrl === full && node.about?.["@id"] === entity["@id"], subroute, "Inconsistent primary image data");
      check(pageEntity?.image===full && pageEntity?.primaryImageOfPage?.url===full && pageEntity?.thumbnailUrl===node?.thumbnailUrl,subroute,"Incorrect preferred image or thumbnail");
      const mainPhotos = document.images.filter(i=>/^\/(product-photos|visual-aids|catalog\/(photos|aids)|media)\//.test(i.src));
      check(mainPhotos.every(i=>i.src===img||i.src===product.visualAidImage),subroute,"Competing product photo on page");
      check(mainPhotos.some(i=>i.src===img && i.fetchpriority==="high"),subroute,"Product image is not prioritised");
      check(node?.width === (pic?.width ?? product.visualAidWidth) && node?.height === (pic?.height ?? product.visualAidHeight), subroute, "Image dimensions");
      check(document.h1s.length === 1 && document.h1s[0].includes(product.brandName), subroute, "Incorrect H1");
      check((document.meta("description")[0] || "").length <= 170, subroute, "Unnecessarily long description");
    }
    check(visualPage.anchors.some((href) => hrefPath(href) === route), visualRoute, "Missing crawlable link to the canonical product page");
  } catch (error) {
    check(false, route, error.message);
  }
}

// Keep a live-site audit gentle: no more than four requests in flight.
let nextIndex = 0;
await Promise.all(Array.from({ length: Math.min(4, products.length) }, async () => {
  while (nextIndex < products.length) {
    const index = nextIndex++;
    await auditProduct(products[index]);
  }
}));
records.sort((first, second) => first.slug.localeCompare(second.slug));
check(records.length === products.length, "/product-portfolio", `Audited ${records.length} of ${products.length} products`);
for (const field of ["title", "description", "canonical"]) {
  const seen = new Map();
  for (const record of records) {
    check(Boolean(record[field]), record.slug, `Missing ${field}`);
    check(!seen.has(record[field]), record.slug, `Duplicate ${field} shared with ${seen.get(record[field])}`);
    seen.set(record[field], record.slug);
  }
}

for (const [route, detailPrefix] of [["/product-portfolio", "/product-portfolio/"], ["/doctor-presentation", "/doctor-presentation/"]]) {
  try {
    const page = parseHtml(await getPage(route), route);
    auditBasics(page, route, absolute(route));
    // Check the actual HTML, before React swaps any streamed fallback content.
    const cards = new Set(page.cardIds);
    check(page.cardIds.length === products.length && products.every(p => cards.has("product-" + p.slug)),
      route, "Each product must have exactly one server-rendered card");
    const linked = new Set(page.anchors);
    const items = page.nodes.find(n => hasType(n,"ItemList"))?.itemListElement ?? [];
    check(items.length === products.length && items.every(i => linked.has(hrefPath(i.url))),route,"Catalogue structured links must match visible items");
    for (const product of products) {
      check(linked.has(`${detailPrefix}${productSlug(product.slug)}`), route, `No server-rendered link for ${productSlug(product.slug)}; catalogue must be discoverable without running JavaScript`);
    }
  } catch (error) { check(false, route, error.message); }
}

try {
  const sitemap = await getPage("/sitemap.xml");
  // Do not mistake image:loc values for page URLs.
  const locations = [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((match) => decode(match[1]));
  check(new Set(locations).size === locations.length, "/sitemap.xml", "Duplicate sitemap URLs");
  for (const product of products) {
    check(locations.includes(absolute(`/product-portfolio/${productSlug(product.slug)}`)), "/sitemap.xml", `Canonical product ${productSlug(product.slug)} missing from sitemap`);
    check(!locations.includes(absolute(`/doctor-presentation/${productSlug(product.slug)}`)), "/sitemap.xml", `Duplicate visual-aid URL for ${productSlug(product.slug)} is included despite its product canonical`);
  }
  const blocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m => m[1]);
  check(sitemap.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'), "/sitemap.xml", "Missing image sitemap namespace");
  check(blocks.length === locations.length, "/sitemap.xml", "Expected one page URL per entry");
  for (const block of blocks) {
    const url = decode(block.match(/<loc>(.*?)<\/loc>/)?.[1]);
    const page = new URL(url);
    check(page.origin === canonicalOrigin && !page.hash && !page.search, "/sitemap.xml", "Non-canonical URL " + url);
    check(!/^\/(admin|api|basket)(?:\/|$)/.test(page.pathname), "/sitemap.xml", "Private URL " + url);
    const images = [...block.matchAll(/<image:loc>(.*?)<\/image:loc>/g)].map(m => decode(m[1]));
    check(new Set(images).size === images.length, url, "Duplicate sitemap image");
    check(!/<image:image>[\s\S]*<lastmod>/.test(block), url, "Sitemap date must precede image extensions");
    if (page.pathname.startsWith("/product-portfolio/")) {
      const modified = Date.parse(block.match(/<lastmod>(.*?)<\/lastmod>/)?.[1] ?? "");
      check(Number.isFinite(modified) && modified <= Date.now(), url, "Missing, invalid or future product date");
    }
  }
  for (const p of products) {
    const url = absolute("/product-portfolio/" + productSlug(p.slug));
    const block = blocks.find(b => b.includes("<loc>" + url + "</loc>")) || "";
    for (const file of [p.productImages?.[0]?.src,p.visualAidImage].filter(Boolean)) {
      check(block.includes("<image:loc>" + absolute(file) + "</image:loc>"), "/sitemap.xml", "Missing image " + file);
    }
  }
} catch (error) { check(false, "/sitemap.xml", error.message); }

try {
  const robots = await getPage("/robots.txt");
  check(robots.includes(absolute("/sitemap.xml")) === isRelease, "/robots.txt", "Incorrect sitemap announcement for this build");
  const groups = [];
  let group;
  let startedRules = false;
  for (const rawLine of robots.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    const match = line.match(/^(user-agent|allow|disallow):\s*(.*)$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    if (key === "user-agent") {
      if (!group || startedRules) {
        group = { agents: [], rules: [] };
        groups.push(group);
      }
      group.agents.push(match[2].toLowerCase());
      startedRules = false;
    } else if (group) {
      group.rules.push({ allow: key === "allow", path: match[2] });
      startedRules = true;
    }
  }
  const specific = groups.filter((item) => item.agents.includes("googlebot"));
  const applicable = specific.length ? specific : groups.filter((item) => item.agents.includes("*"));
  function canCrawl(route) {
    const matching = applicable.flatMap((item) => item.rules).filter((rule) => {
      if (!rule.path) return false;
      const end = rule.path.endsWith("$");
      const pattern = rule.path.replace(/\$$/, "").split("*").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*");
      return new RegExp(`^${pattern}${end ? "$" : ""}`).test(route);
    }).sort((first, second) => second.path.length - first.path.length || Number(second.allow) - Number(first.allow));
    return !matching.length || matching[0].allow;
  }
  for (const route of ["/admin", "/admin/", "/api/admin", "/basket"]) {
    check(!canCrawl(route), "/robots.txt", `Private path allowed: ${route}`);
  }
  const publicPaths = ["/", "/product-portfolio", "/doctor-presentation", ...products.flatMap(p => [
    `/product-portfolio/${productSlug(p.slug)}`, ...(p.productImages ?? []).map(photo => photo.src), p.visualAidImage,
  ])];
  for (const route of publicPaths.filter(Boolean)) {
    check(canCrawl(route) === isRelease, "/robots.txt", `Unexpected robots rule for ${route}`);
  }
} catch (error) { check(false, "/robots.txt", error.message); }

const report = {
  checkedAt: new Date().toISOString(),
  mode, source: baseUrl || path.basename(output),
  richResult: "The catalogue uses informational pages with breadcrumbs and verified images. No Product, Offer, rating or review markup is expected.",
  productCount: products.length,
  productPagesAudited: records.length,
  visualAidPagesAudited,
  assertions,
  passed: failures.length === 0,
  failureCount: failures.length,
  failures,
  products: records,
};
if (options.has("--report")) {
  const destination = path.resolve(root, options.get("--report"));
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Report: ${destination}`);
}
console.log(`${report.passed ? "PASS" : "FAIL"}: ${records.length}/${products.length} product pages and ${visualAidPagesAudited}/${products.length} visual aids; ${assertions} SEO checks; ${failures.length} failures.`);
if (failures.length) {
  for (const failure of failures.slice(0, 30)) console.error(`${failure.route}: ${failure.message}`);
  if (failures.length > 30) console.error(`... plus ${failures.length - 30} more failures${options.has("--report") ? " in the report" : "; use --report to save all details"}.`);
  process.exitCode = 1;
}
