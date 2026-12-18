"use client";
import {useEffect,useRef,useState} from "react";

export type Featured={slug:string;brand:string;src:string};
export default function PhotoStage({items,playing}:{items:Featured[];playing:boolean}) {
  const [idx,select]=useState(0);
  const start=useRef(0);
  const move=(delta:number)=>select(i=>(i+delta+items.length)%items.length);
  useEffect(()=>{
    if(!playing||items.length<2)return;
    const timer=setTimeout(()=>select(i=>(i+1)%items.length),4600);
    return ()=>clearTimeout(timer);
  },[playing,idx,items.length]);
  const active=items[idx%items.length];
  return (
    <div className="pc-plate pc-photo-plate" role="group" aria-label="Featured product photos"
      tabIndex={items.length>1 ? 0 : undefined} aria-keyshortcuts="ArrowLeft ArrowRight Space"
      onKeyDown={e=>{
        if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;
        e.preventDefault();
        move(e.key==="ArrowLeft"?-1:1);
      }}
      onPointerDown={e=>{start.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerUp={e=>{
        const dx=e.clientX-start.current;
        if(Math.abs(dx)>32 || Math.abs(dx)<5)move(dx>32?-1:1);
      }}>
      <img className="pc-photo-feature" key={active.slug} draggable={false} src={active.src} alt={active.brand} />
    </div>
  );
}
