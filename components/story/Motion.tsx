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
        const el=item.target as HTMLElement;
        if(!item.isIntersecting&&item.boundingClientRect.top>0){
          el.classList.add("pc-wait");
          continue;
        }
        if(el.classList.contains("pc-wait"))el.classList.add("pc-in");
        watcher.unobserve(el);
      }
    },{rootMargin:"0px 0px 32px 0px",threshold:0});
    // Use the observer's layout snapshot instead of forcing a second layout
    // while the header, font and preference dialog are being mounted.
    root.querySelectorAll("[data-rise]").forEach(el=>watcher.observe(el));
    return ()=>watcher.disconnect();
  },[]);
  return <div aria-hidden className="pc-scroll" ref={line}/>;
}
