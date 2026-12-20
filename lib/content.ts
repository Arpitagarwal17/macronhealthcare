import { cache } from "react";
import { unstable_cache } from "next/cache";
import { publicationTag } from "./publication";
const db = require("../admin/database.cjs");
import initial from "@/content/defaults.json";
import packLabels from "@/content/pack-labels.json";
import publishedPhotos from "@/content/published-photos.json";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Product, RetailDetails } from "@/data/products";
import { company as original } from "@/data/company";
import { productDownloads } from "@/data/downloads";
const { prepareSite } = require("./siteSettings.cjs");

export type Site = (typeof import("@/content/defaults.json"))["site"];
export type Website = { version:number; updated:string; products:Product[]; site:Site; };
// Project the private record before passing any product into React, metadata or JSON-LD.
type StoredRetail = RetailDetails & { display?: Partial<Record<keyof RetailDetails,boolean>> };
function publicProduct({retail,...product}: Product,v:Site["visibility"]): Product {
  const options=retail as StoredRetail|undefined;
  const shown:RetailDetails={};
  for(const field of ["mrp","packSize","gst"] as const){
    if(v[field] && options?.display?.[field]===true && options[field])shown[field]=options[field];
  }
  const hide={...product.hidden};
  for(const key of ["form","composition","photo","aid","download","enquiry","marketer","related"] as const){
    if(!v[key])hide[key]=true;
  }
  if(Object.keys(hide).length)product.hidden=hide;
  if(hide.name)product.brandName="Product";
  if(hide.form)product.dosageForm="";
  if(hide.category)delete product.category;
  if(hide.area)delete product.area;
  if(hide.composition)product.composition="";
  if(hide.seo||hide.composition||hide.form||hide.name){
    delete product.seoTitle;
    delete product.seoDescription;
    delete product.seoImage;
    delete product.aidSeoTitle;
    delete product.aidSeoDescription;
    delete product.aidSeoImage;
  }
  if (hide.photo) delete product.seoImage;
  if (hide.aid) delete product.aidSeoImage;
  if(hide.photo)product.productImages=[];
  else if(hide.name||hide.form)product.productImages=product.productImages?.map(p=>({...p,label:product.brandName}));
  if(hide.aid){
    product.visualAidImage="";
    product.visualAidWidth=product.visualAidHeight=0;
  }
  return Object.keys(shown).length?{...product,retail:shown}:product;
}
function published(data:Website):Website {
  const s=data.site;
  prepareSite(s,initial.site);
  const v=s.visibility;
  if(!v.showPresence&&s.hero.link==="/#our-presence")s.hero.link="/";
  if(!v.showAbout&&s.hero.link==="/#about-us")s.hero.link="/about";
  if(!v.showCare&&s.hero.link==="/#patients-and-doctors")s.hero.link="/about";
  if(!v.categories&&s.hero.link==="/#portfolio")s.hero.link="/product-portfolio";
  // Keep drafts and deleted records off all public routes and client props.
  data.products = data.products.filter(p=>p.status === "visible").map(p=>publicProduct(p,v));
  return data;
}

function bundledPublication():Website {
  const snapshot=published(structuredClone(initial) as Website);
  // Preserve the published image links in metadata, downloads and the sitemap.
  // next.config.ts serves those paths directly from the matching shipped files.
  const photos:Record<string,string>=publishedPhotos;
  for(const product of snapshot.products){
    const photo=product.productImages?.[0];
    if(photo && photos[product.slug] && photo.src==="/product-photos/"+product.slug+".jpg"){
      photo.src=photos[product.slug];
    }
  }
  return snapshot;
}

// React cache only covers a single render. All public routes, including the
// sitemap and version checks, share one published projection in the Data Cache.
// Never cache the admin document, account data or revision history here.
type Publication = {website:Website; retryAfter?:never} | {website:null; retryAfter:number};
let loading:Promise<Publication>|undefined;
async function readPublication():Promise<Publication> {
  try {
    const record=await db.read(db.siteKey,6500);
    const website=record?.data?.website;
    if(!Number.isSafeInteger(website?.version)||!Array.isArray(website?.products))throw new Error("Invalid publication");
    return {website:published(website)};
  } catch {
    // Cache failures as well so the database isn't retried on every visit.
    console.warn("Publication storage unavailable. Serving the bundled catalogue.");
    return {website:null,retryAfter:Date.now()+60*1000};
  }
}
const cloudPublication=unstable_cache(
  async()=> {
    loading??=readPublication().finally(()=>{loading=undefined});
    return loading;
  },
  ["macron-public-catalogue-v3", db.scope, process.env.VERCEL_GIT_COMMIT_SHA || "local"],
  {tags:[publicationTag],revalidate:false}
);
// A good snapshot does not expire on a timer. Invalidate it on a successful
// publish. Only a failed load needs a timed retry, via the version endpoint.
export const publication = cache(async (): Promise<Publication> => {
  if(process.env.VERCEL_ENV === "production" || process.env.MACRON_CLOUD === "1"){
    if(process.env.DATABASE_URL){
      try {
        return await cloudPublication();
      } catch {
        console.warn("Publication cache unavailable. Serving the bundled catalogue.");
      }
    }
    return {website:null,retryAfter:0};
  }
  const saved=join(process.env.MACRON_DATA_DIR || join(process.cwd(),"private"),"website.json");
  return {website:published(existsSync(saved)?JSON.parse(readFileSync(saved,"utf8")):structuredClone(initial) as Website)};
});
export const content = cache(async (): Promise<Website> => {
  const {website}=await publication();
  return website ? structuredClone(website) : bundledPublication();
});
const originalProducts = new Map(initial.products.map(product => [product.slug, product]));
const packDescriptions: Record<string, string> = packLabels;

// Attach the reviewed label only to the public portfolio copy. A formulation
// edited by an admin must never inherit an old ingredient or strength.
function portfolioProduct(product: Product, company: string): Product {
  const photos = product.productImages;
  if (!photos?.length) return product;
  const original = originalProducts.get(product.slug);
  const reviewed = original && !product.hidden?.name && !product.hidden?.form &&
    !product.hidden?.composition && original.composition === product.composition &&
    original.brandName === product.brandName && original.dosageForm === product.dosageForm;
  const description = reviewed && packDescriptions[product.slug];
  const name = description ? product.brandName + " " + description
    : [product.brandName, product.dosageForm].filter(Boolean).join(" ");
  const label = product.hidden?.marketer ? name : name + " by " + company;
  return {...product, productImages: [{...photos[0], label}, ...photos.slice(1)]};
}

export const catalog = cache(async (visual=false) => {
  const {products,site} = await content();
  return visual ? products.filter(p=>!!p.visualAidImage).map(({retail,...slide})=>slide)
    : products.map(product => portfolioProduct(product, site.company.name));
});

// Only send the data used by filters and cards through the client boundary.
// Detail pages and structured data continue to use the full published records.
export function catalogCards(products: Product[]): Product[] {
  return products.map(({slug, brandName, composition, dosageForm, category, area, hidden, retail,
    productImages, visualAidImage, visualAidWidth, visualAidHeight}) => ({
    slug, brandName, composition, dosageForm, category, area, hidden, retail,
    productImages: productImages?.slice(0, 1), visualAidImage, visualAidWidth, visualAidHeight,
  }));
}

export async function companyInfo() {
  const { company:c,about } = (await content()).site;
  const old = original.contactLinks;
  return {
    ...original, name:c.name.toUpperCase(), displayName:c.name, director:about.director,
    servingSince:c.year, tagline:c.tagline, email:c.email, contactNumbers:[c.phone],
    contactLinks:{
      ...old, phone:{...old.phone,display:c.phone,href:"tel:+"+c.phone.replace(/\D/g,"")},
      email:{...old.email,display:c.email,href:"mailto:"+c.email},
      whatsapp:{...old.whatsapp,display:c.whatsapp,href:"https://wa.me/"+c.whatsapp.replace(/\D/g,"")+"?text="+encodeURIComponent("Hello "+c.name+", I would like to know more about your products.")},
    },
    registrations:[{label:"GSTIN",value:c.gstin}],
    addresses:[
      {city:c.city2,role:"Operational depot",label:c.city2+" Depot / Operational Address",lines:[c.address2],map:true},
      {city:c.city1,role:"Registered office",label:"Registered Office "+c.city1,lines:[c.address1],map:false},
    ],
  };
}
export async function documents() {
  const d=(await content()).site.documents;
  return {
    productCard:{...productDownloads.productCard,label:d.cardLabel,href:d.card},
    productList:{...productDownloads.productList,label:d.mrpLabel,href:d.mrp,fileName:d.mrp.startsWith("/media/")?"macron-mrp-list.pdf":productDownloads.productList.fileName},
  };
}
