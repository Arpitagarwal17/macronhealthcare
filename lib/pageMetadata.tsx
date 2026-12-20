import type { Metadata } from "next";
import { absoluteUrl } from "@/data/seo";
import { content, type Site } from "@/lib/content";
import type { Product } from "@/data/products";

type Key = "home" | "portfolio" | "visual" | "about" | "company" | "contact" | "privacy" | "terms" | "cookies";
type Cover = {src: string; width: number; height: number};
type Entry = {label: string; path: string; title: string; description: string; image?: Cover; defaultImage: Cover};
export const search: {
  siteName(site: Site): string;
  pageEntry(site: Site, key: Key): Entry;
  productEntry(site: Site, product: Product, visual: boolean): Entry;
} = require("./search.cjs");

export function socialMetadata(entry:Entry, site:Site, canonical = entry.path, imageAlt?:string): Metadata {
  const {title,description,path} = entry;
  const {src,width,height} = entry.image || entry.defaultImage;
  const url=absoluteUrl(src);
  const alt=imageAlt ?? (entry.label === "Homepage" ? search.siteName(site) : title);
  const type=/\.jpe?g$/i.test(src)?"image/jpeg":/\.webp$/i.test(src)?"image/webp":"image/png";
  return {
    title:{absolute:title}, description, alternates:{canonical},
    openGraph:{title,description,siteName:search.siteName(site),url:absoluteUrl(path),locale:"en_IN",
      type:"website",images:[{url,width,height,type,alt}]},
    twitter:{card:"summary_large_image",title,description,images:[{url,alt}]},
  };
}

export async function pageMetadata(key:Key) {
  const {site}=await content();
  return socialMetadata(search.pageEntry(site,key),site);
}

// Describe the hierarchy without adding visible elements or extra client JavaScript.
export async function PageSchema({page}:{page:Key}) {
  const {site}=await content();
  const {title,description,path,label}=search.pageEntry(site,page);
  const url=absoluteUrl(path);
  const type = page==="contact"?"ContactPage":page==="about"||page==="company"?"AboutPage":
    page==="portfolio"||page==="visual"?"CollectionPage":"WebPage";
  const data={
    "@context":"https://schema.org","@type":type,"@id":url+"#webpage",url,
    name:title,description,inLanguage:"en-IN",
    isPartOf:{"@id":absoluteUrl("/#website")},publisher:{"@id":absoluteUrl("/#organization")},
    ...(page==="home" || page==="company" || page==="about" ? {about:{"@id":absoluteUrl("/#organization")}}:{}),
    ...(page==="home"?{}:{breadcrumb:{
      "@type":"BreadcrumbList","@id":url+"#breadcrumb",
      itemListElement:[
        {"@type":"ListItem",position:1,name:"Home",item:absoluteUrl("/")},
        {"@type":"ListItem",position:2,name:label,item:url},
      ]}}),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,"\\u003c")}} />;
}
