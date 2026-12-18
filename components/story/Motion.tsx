"use client";
import {useEffect,useRef} from "react";

export default function Motion(){
  const line=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const root=line.current!.parentElement!;
    const reduced=matchMedia("(prefers-reduced-motion:reduce)");
    if(reduced.matches)return;
    const watcher=new IntersectionObserver(entries=>{
      for(const item of entries){
        if(!item.isIntersecting)continue;
        const el=item.target as HTMLElement;
        el.classList.add("pc-in");
        watcher.unobserve(el);
      }
    },{rootMargin:"0px 0px 32px 0px",threshold:0});
    const below=Array.from(root.querySelectorAll<HTMLElement>("[data-rise]"))
      .filter(el=>el.getBoundingClientRect().top>=innerHeight);
    for(const el of below){el.classList.add("pc-wait");watcher.observe(el)}
    return ()=>watcher.disconnect();
  },[]);
  return <div aria-hidden className="pc-scroll" ref={line}/>;
}