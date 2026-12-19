import { retailFacts } from "@/data/retailFacts";
import type { Metadata } from "next";
import { content } from "@/lib/content";
import { getProductDisplayName, getProductImageAlt } from "@/data/productMeta";
import { getProductCategory, productCategories } from "@/data/productCategories";
import type { Product } from "@/data/products";
import { productSlug, thumbnailUrl } from "@/data/productUrls";
import { absoluteUrl } from "@/data/seo";
import { search, socialMetadata } from "./pageMetadata";

/** All routes and image metadata share the same canonical brand and source assets. */
async function details(product: Product, visual = false) {
  const slug = productSlug(product.slug);
  const url = absoluteUrl("/product-portfolio/" + slug);
  const aidUrl = absoluteUrl("/doctor-presentation/" + slug);
  const name = getProductDisplayName(product);
  const photo = visual ? undefined : product.productImages?.[0];
  const image = {
    url: photo||product.visualAidImage?absoluteUrl(photo?.src ?? product.visualAidImage):"",
    width: photo?.width ?? product.visualAidWidth,
    height: photo?.height ?? product.visualAidHeight,
    alt: getProductImageAlt(product, !photo),
    type: "image/jpeg",
  };
  const {site} = await content();
  const {title,description} = search.productEntry(site,product,visual);
  return {url,aidUrl,name,image,title,description};
}

export async function getProductMetadata(product: Product, visual = false): Promise<Metadata> {
  const {site} = await content();
  const row = search.productEntry(site,product,visual);
  // The visual aid has a distinct share URL, with the product page canonical for indexing.
  return socialMetadata(row,site,absoluteUrl("/product-portfolio/" + productSlug(product.slug)));
}

async function imageNode(product: Product, visual: boolean) {
  const { url, image } = await details(product, visual);
  return {
    "@type": "ImageObject",
    "@id": url + (visual ? "#visual-aid" : "#photo"),
    name: image.alt,
    url: image.url,
    contentUrl: image.url,
    thumbnailUrl: absoluteUrl(thumbnailUrl(product, visual)),
    width: image.width, height: image.height, encodingFormat: image.type,
    about: { "@id": url + "#product" },
  };
}

function trail(visual: boolean, name: string, url: string) {
  return {
    "@type": "BreadcrumbList",
    "@id": url + "#breadcrumb",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: visual ? "Visual Aids" : "Product Portfolio",
        item: absoluteUrl(visual ? "/doctor-presentation" : "/product-portfolio") },
      { "@type": "ListItem", position: 3, name, item: url },
    ],
  };
}

export async function getProductStructuredData(product: Product, visual = false) {
  const { url, aidUrl, name, title, description } = await details(product, visual);
  const page = visual ? aidUrl : url;
  const productId = url + "#product";
  const aid = product.visualAidImage ? await imageNode(product, true) : null;
  const primary = visual || !product.productImages?.[0] ? aid : await imageNode(product, false);
  const webPage = {
    "@type": "WebPage",
    "@id": page + "#webpage",
    url: page, name: title, description, inLanguage: "en-IN",
    isPartOf: { "@id": absoluteUrl("/#website") },
    publisher: { "@id": absoluteUrl("/#organization") },
    mainEntity: { "@id": visual && primary ? primary["@id"] : productId },
    primaryImageOfPage: primary?{ "@id": primary["@id"] }:undefined,
    about: { "@id": productId },
    breadcrumb: { "@id": page + "#breadcrumb" },
    hasPart: product.composition?{
      "@type": "WebPageElement",
      "@id": page + "#composition",
      name: "Composition",
      text: product.composition,
    }:undefined,
  };
  const breadcrumb = trail(visual, name, page);
  if (visual) return { "@context": "https://schema.org", "@graph": [webPage, aid, breadcrumb] };

  // This information catalogue has no verified sales offers or customer ratings.
  // A maximum retail price in the company price list is not an offer to sell.
  const entity = {
    "@type": "Product",
    "@id": productId,
    name, url,
    mainEntityOfPage: { "@id": webPage["@id"] },
    brand: product.hidden?.name?undefined:{ "@type": "Brand", name: product.brandName },
    category: product.dosageForm||undefined,
    image: primary?[primary.contentUrl]:undefined,
    description: !product.composition?description:`${name}. Composition: ${product.composition.replace(/\.$/, "")}. Marketed by ${(await content()).site.company.name}.`,
    additionalProperty: [
      ...(product.composition?[{ "@type": "PropertyValue", name: "Composition", value: product.composition }]:[]),
      ...(product.dosageForm?[{ "@type": "PropertyValue", name: "Dosage form", value: product.dosageForm }]:[]),
      ...retailFacts(product).map(({name,value})=>({"@type":"PropertyValue",name,value})),
    ],
    subjectOf: aid ? { "@id": aid["@id"] } : undefined,
  };
  return {
    "@context": "https://schema.org",
    "@graph": [webPage, entity, ...(primary?[primary]:[]), ...(aid && primary !== aid ? [aid] : []), breadcrumb],
  };
}

export async function catalogueList(products: Product[], visual = false) {
  const route = visual ? "/doctor-presentation" : "/product-portfolio";
  const ordered = [...productCategories,"More products"].flatMap(category => products
    .filter(p => (p.hidden?.category?"More products":p.category ?? getProductCategory(p.dosageForm)) === category)
    .sort((a, b) => a.brandName.localeCompare(b.brandName, "en", { numeric: true, sensitivity: "base" })));
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: (await content()).site.company.name + (visual ? " Visual Aids" : " Product Portfolio"),
    url: absoluteUrl(route),
    numberOfItems: products.length,
    itemListOrder: "https://schema.org/ItemListUnordered",
    itemListElement: ordered.map((p, index) => ({
      "@type": "ListItem", position: index + 1,
      url: absoluteUrl(route + "/" + productSlug(p.slug)),
      name: getProductDisplayName(p) + (visual ? " visual aid" : ""),
    })),
  };
}
