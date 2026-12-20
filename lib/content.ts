import { cache } from "react";
import { unstable_cache } from "next/cache";
import { get } from "@vercel/blob";
import initial from "@/content/defaults.json";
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

// React cache only covers a single render. All public routes, including the
// sitemap and version checks, share one published projection in the Data Cache.
// Never cache the admin document, account data or revision history here.
let loading:Promise<Website|null>|undefined;
async function readPublication():Promise<Website|null> {
  try {
    const source=await get("macron/v1/website.json",{
      access:"private",useCache:false,abortSignal:AbortSignal.timeout(3500)
    });
    if(!source?.stream)throw new Error("Site content unavailable");
    const {website}=await new Response(source.stream).json();
    if(!Number.isSafeInteger(website?.version)||!Array.isArray(website?.products))throw new Error("Invalid publication");
    return published(website);
  } catch {
    // Cache the failed attempt too, so a paused store isn't hit per visitor.
    console.warn("Publication storage unavailable. Serving the bundled catalogue.");
    return null;
  }
}
const cloudPublication=unstable_cache(
  async()=>loading??=readPublication().finally(()=>{loading=undefined}),
  ["macron-public-catalogue-v1"],
  {tags:["macron-publication"],revalidate:3600}
);
export const content = cache(async (): Promise<Website> => {
  if(process.env.VERCEL_ENV === "production" || process.env.MACRON_CLOUD === "1"){
    if(process.env.BLOB_READ_WRITE_TOKEN){
      try {
        const snapshot=await cloudPublication();
        if(snapshot)return structuredClone(snapshot);
      } catch {
        console.warn("Publication cache unavailable. Serving the bundled catalogue.");
      }
    }
    return published(structuredClone(initial) as Website);
  }
  const saved=join(process.env.MACRON_DATA_DIR || join(process.cwd(),"private"),"website.json");
  return published(existsSync(saved)?JSON.parse(readFileSync(saved,"utf8")):structuredClone(initial) as Website);
});
export async function catalog(visual=false) {
  const products = (await content()).products;
  return visual ? products.filter(p=>!!p.visualAidImage).map(({retail,...slide})=>slide) : products;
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
