"use client";

import Link from "next/link";
import { ArrowRight, Menu, Search, ShoppingBasket, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useBasket } from "@/components/useBasket";

import { useWebsite } from "./WebsiteSettings";
import ThemeToggle from "./ThemeToggle";

// Only the presentation and basket routes need a live basket subscription.
function BasketLink() {
  const {count,isReady}=useBasket();
  return <Link href="/basket" className="mc-icon mc-basket" aria-label={"Presentation basket, "+(isReady?count:0)+" products"}>
    <ShoppingBasket size={21}/>{isReady&&count>0&&<span>{count}</span>}
  </Link>;
}

export default function Header(){
  const {brand,company,visibility:v}=useWebsite();
  const navigation = [
  ["/",brand.home], ["/about",brand.about], ["/product-portfolio",brand.products], ["/doctor-presentation",brand.visual]
].filter((_,i)=>[v.navHome,v.navAbout,v.navProducts,v.navVisual&&v.aid][i]);

  const pathname=usePathname();
  const [panel,setPanel]=useState<"menu"|"search"|null>(null);
  const header=useRef<HTMLElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const trigger=useRef<HTMLButtonElement|null>(null);
  const basket=pathname==="/basket"||pathname.startsWith("/doctor-presentation");
  const close=()=>setPanel(null);
  useEffect(()=>setPanel(null),[pathname]);
  useEffect(()=>{
    if(!panel)return;
    if(panel==="search")search.current?.focus({preventScroll:true});
    const outside=(e:Event)=>{if(!header.current?.contains(e.target as Node))setPanel(null)};
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape"){setPanel(null);trigger.current?.focus({preventScroll:true})}};
    const resize=()=>{if(panel==="menu"&&window.innerWidth>=840)setPanel(null)};
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    document.addEventListener("keydown",esc);
    window.addEventListener("resize",resize);
    return ()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside);
      document.removeEventListener("keydown",esc);window.removeEventListener("resize",resize)};
  },[panel]);
  const flip=(id:"menu"|"search")=>(e:React.MouseEvent<HTMLButtonElement>)=>{
    trigger.current=e.currentTarget;setPanel(panel===id?null:id);
  };
  return <header className="mc-header" ref={header}>
    <div className="mc-boundary mc-headbar" data-search={panel==="search"}>
      {v.logo?<Link href="/" className="mc-brand" onClick={close} aria-label={company.name+" home"}>
        <img src={brand.logo} alt={company.name} width={1168} height={444} fetchPriority="high" decoding="async"/>
      </Link>:<span/>}
      <nav className={"mc-nav"+(panel==="menu"?" mc-open":"")} id="main-menu" aria-label="Primary navigation">
        {navigation.map(([path,label])=><Link key={path} href={path} prefetch={false} onClick={close}
          aria-current={(path==="/"?pathname==="/":pathname===path||pathname.startsWith(path+"/"))?"page":undefined}>{label}</Link>)}
      </nav>
      <div className="mc-tools">
        <ThemeToggle />
        {basket&&v.aid&&<BasketLink/>}
        {v.search&&<><form onSubmit={close} action="/product-portfolio" method="get" role="search" id="product-search" hidden={panel!=="search"}>
          <Search size={18} aria-hidden="true"/>
          <input ref={search} autoComplete="off" type="search" enterKeyHint="search" name="q" placeholder="Search products" aria-label="Search products by name or composition" required />
          <button className="mc-icon" aria-label="Show results" type="submit"><ArrowRight aria-hidden size={19}/></button>
        </form>
        <button type="button" className="mc-icon mc-search" aria-expanded={panel==="search"} aria-controls="product-search"
          onClick={flip("search")} aria-label={panel==="search"?"Close search":"Search products"}>
          {panel==="search" ? <X size={20} aria-hidden/> : <><Search size={18} strokeWidth={2} aria-hidden/><span className="search-words">Search products</span></>}
        </button></>}
        {navigation.length>0&&<button type="button" aria-expanded={panel==="menu"} aria-controls="main-menu"
          aria-label={panel==="menu"?"Close menu":"Open menu"} className="mc-icon mc-menu" onClick={flip("menu")}>
          {panel==="menu"?<X/>:<Menu/>}
        </button>}
      </div>
    </div>
  </header>;
}
