import { cache } from "react";
import { get } from "@vercel/blob";
import initial from "@/content/defaults.json";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Product, RetailDetails } from "@/data/products";
import { company as original } from "@/data/company";
import { productDownloads } from "@/data/downloads";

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
  }
  if(hide.photo)product.productImages=[];
  else if(hide.name||hide.form)product.productImages=product.productImages?.map(p=>({...p,label:product.brandName}));
  if(hide.aid){
    product.visualAidImage="";
    product.visualAidWidth=product.visualAidHeight=0;
  }
  return Object.keys(shown).length?{...product,retail:shown}:product;
}
export const content = cache(async (): Promise<Website> => {
  const folder = process.env.MACRON_DATA_DIR || join(process.cwd(), "private");
  const saved = join(folder, "website.json");
  let data: Website;
  if(process.env.BLOB_READ_WRITE_TOKEN && (process.env.VERCEL_ENV === "production" || process.env.MACRON_CLOUD === "1")){
    const source=await get("macron/v1/website.json",{access:"private",useCache:false});
    if(!source?.stream)throw new Error("Site content unavailable");
    data=(await new Response(source.stream).json()).website;
  }else{
    data=existsSync(saved)?JSON.parse(readFileSync(saved,"utf8")):structuredClone(initial) as Website;
  }
  const s=data.site;
  // Retain custom copy while bringing pre-existing headings up to date.
  s.hero.headline=s.hero.headline.replace(/^(Care you\s+can )trust(?=\.?\s*$)/i,"$1Trust");
  s.hero.brandTitle=s.hero.brandTitle.replace(/^Featured brands(?=\.?\s*$)/i,"Featured Brands");
  s.categories.heading=s.categories.heading.replace(/^Product portfolio(?=\.?\s*$)/i,"Product Portfolio");
  s.catalogue.portfolioTitle=s.catalogue.portfolioTitle.replace(/^Product portfolio\.?\s*$/i,"Product Portfolio");
  s.catalogue.visualTitle=s.catalogue.visualTitle.replace(/^Visual aids\.?\s*$/i,"Visual Aids");
  // Older saved homepages have tabs for the former timed banner.
  if ("navTitle" in s.hero && s.hero.view === "View products") s.hero.view = initial.site.hero.view;
  const v=s.visibility={...initial.site.visibility,...s.visibility,showBrands:s.hero.showBrands,showAbout:s.home.showAbout,showCare:s.home.showCare,showWhatsApp:s.company.showWhatsApp};
  if(!v.showCare&&s.hero.link==="/#patients-and-doctors")s.hero.link="/about";
  if(!v.categories&&s.hero.link==="/#portfolio")s.hero.link="/product-portfolio";
  // Keep drafts and deleted records off all public routes and client props.
  data.products = data.products.filter(p=>p.status === "visible").map(p=>publicProduct(p,v));
  return data;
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
