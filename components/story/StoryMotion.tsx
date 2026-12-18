"use client";
import {useEffect} from "react";

export default function StoryMotion(){
  useEffect(()=>{
    const host=document.querySelector<HTMLElement>(".mc-page");
    if(!host)return;
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const photos=Array.from(host.querySelectorAll<HTMLElement>("[data-depth]"));
    const nodes=Array.from(host.querySelectorAll<HTMLElement>("[data-story], [data-depth]"));
    const observer=new IntersectionObserver(rows=>{
      rows.forEach(({target,isIntersecting})=>{
        if(isIntersecting){target.classList.add("mc-arrived");observer.unobserve(target)}
      });
    },{threshold:.09});
    host.classList.add("mc-moving");
    for(const node of nodes) observer.observe(node);
    let frame=0;
    const paint=()=>{
      frame=0;
      if(motion.matches)return;
      photos.forEach(node=>{
        const box=node.getBoundingClientRect();if(box.bottom<=0||box.top>=innerHeight)return;
        const offset=(box.top+box.height*.5-innerHeight*.5)/innerHeight;
        node.style.setProperty("--mc-depth",Math.min(4,Math.max(-4,-offset*8)).toFixed(2)+"%");
      });
    };
    const request=()=>{if(!frame)frame=requestAnimationFrame(paint)};
    window.addEventListener("scroll",request,{passive:true});
    window.addEventListener("resize",request);request();
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();host.classList.remove("mc-moving");window.removeEventListener("scroll",request);window.removeEventListener("resize",request)};
  },[]);
  return null;
}