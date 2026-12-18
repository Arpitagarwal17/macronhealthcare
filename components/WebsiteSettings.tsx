"use client";
import { createContext,useContext } from "react";
import type { Site } from "@/lib/content";
type Preferences=Pick<Site,"brand"|"company"|"documents"|"catalogue"|"visibility">;
const Context=createContext<Preferences | null>(null);
export function WebsiteSettings({value,children}:{value:Preferences; children:React.ReactNode}) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useWebsite() {
  const settings=useContext(Context);
  if(!settings)throw Error("Missing website settings");
  return settings;
}
export function useEnquiry(name:string){
  const {company}=useWebsite();
  return "https://wa.me/"+company.whatsapp.replace(/\D/g,"")+"?text="+
    encodeURIComponent("Hello "+company.name+", I would like to enquire about "+name+".");
}
