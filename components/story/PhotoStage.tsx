"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {ArrowRight,ChevronLeft,ChevronRight} from "lucide-react";
import {productSlug} from "@/data/productUrls";
import {Title} from "./Headline";

export type Featured={slug:string;brand:string;src:string};
export default function PhotoStage({items,heading,playing,interact}:{items:Featured[];heading:string;playing:boolean;interact:()=>void}) {
  const [idx,select]=useState(0);
  const start=useRef(0);
  const move=(delta:number)=>{interact();select(i=>(i+delta+items.length)%items.length)};
  useEffect(()=>{
    if(!playing||items.length<2)return;
    const timer=setTimeout(()=>select(i=>(i+1)%items.length),4600);
    return ()=>clearTimeout(timer);
  },[playing,idx,items.length]);
  const active=items[idx%items.length];
  return <div className="pc-stage"><div className="pc-stage-wrap">
    <div className="pc-stage-heading"><h2><Title text={heading}/></h2></div>
    <div className="pc-plate" style={{display:"grid",placeItems:"center",touchAction:"pan-y"}}
      onPointerDown={e=>{start.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerUp={e=>{const dx=e.clientX-start.current;if(Math.abs(dx)>32)move(dx<0?1:-1)}}>
      <img className="pc-photo-feature" key={active.slug} draggable={false} src={active.src} alt={active.brand}
        style={{width:"min(84%,620px)",height:"auto",maxHeight:"100%",objectFit:"contain",borderRadius:22,background:"white",position:"absolute"}}/>
    </div>
    <div className="pc-product-nav">
      {items.length>1 && <button type="button" className="pc-glass" onClick={()=>move(-1)} aria-label="Previous product"><ChevronLeft/></button>}
      <Link className="pc-product-link" href={"/product-portfolio/"+productSlug(active.slug)}>{active.brand} <ArrowRight size={19}/></Link>
      {items.length>1 && <button type="button" className="pc-glass" onClick={()=>move(1)} aria-label="Next product"><ChevronRight/></button>}
    </div>
  </div></div>
}