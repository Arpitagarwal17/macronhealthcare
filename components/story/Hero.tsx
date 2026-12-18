"use client";
import { useWebsite } from "../WebsiteSettings";
import Headline from "./Headline";
import PhotoStage, { type Featured } from "./PhotoStage";
import type {Site} from "@/lib/content";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import type {CSSProperties} from "react";
import { ArrowRight,ArrowDown,Pause,Play } from "lucide-react";
import Stage from "./Stage";
import { useStorageChoice } from "@/components/StoragePreferences";

const FAMILY_MS = 3000;
const BRANDS_MS = 15400;
const FADE_MS = 850;

export default function Hero({config:c,name,featured,models}:{config:Site["hero"];name:string;featured:Featured[];models:boolean}){
  const {visibility:v}=useWebsite();
  const enabled=c.showBrands && (models || featured.length>0);
  const decision = useStorageChoice();
  const waiting = decision == null;
  const frame=useRef<HTMLDivElement>(null);
  const photo=useRef<HTMLImageElement>(null);
  const [photoReady,setPhotoReady]=useState(false);
  const [brands,setBrands]=useState(false);
  const [paused,setPaused]=useState(false);
  const [reduce,setReduce]=useState(false);
  const [inViewport,setInViewport]=useState(false);
  const [anchored,lock]=useState(false);
  const [stageInitialized,initializeStage]=useState(false);

  // A cached or server-rendered image can finish before React attaches onLoad.
  useEffect(()=>{setPhotoReady(!!photo.current?.complete)},[c.image]);
  useEffect(()=>{
    const media=matchMedia("(prefers-reduced-motion:reduce)");
    const update=()=>{setReduce(media.matches);setPaused(media.matches)};
    update();media.addEventListener("change",update);
    let onScreen=false;
    const visibility=()=>setInViewport(!document.hidden&&onScreen);
    const observer=new IntersectionObserver(([entry])=>{
      onScreen=entry.isIntersecting;
      visibility();
    });
    observer.observe(frame.current!);
    const jump=()=>{
      if(enabled && (location.hash==="#brands"||location.hash==="#packs")){lock(true);setBrands(true)}
    };
    jump();
    window.addEventListener("hashchange",jump);
    document.addEventListener("visibilitychange",visibility);
    return ()=>{
      observer.disconnect();media.removeEventListener("change",update);
      window.removeEventListener("hashchange",jump);
      document.removeEventListener("visibilitychange",visibility);
    };
  },[]);
  // Give the opening photo its full interval after both load and cookie choice.
  // Preparing the models can overlap that interval and must not delay the slide.
  const duration=brands?BRANDS_MS:(c.seconds*1000||FAMILY_MS);
  const running=!waiting&&inViewport&&!paused;
  const playing=enabled&&running&&!anchored&&(brands||photoReady);
  // A mouse can reach a product during the crossfade. Keep the delayed start for touch devices.
  useEffect(()=>{
    if(!brands||!inViewport||stageInitialized)return;
    if(anchored||reduce||matchMedia("(any-hover: hover) and (any-pointer: fine)").matches){initializeStage(true);return}
    const id=window.setTimeout(()=>initializeStage(true),FADE_MS+32);
    return ()=>window.clearTimeout(id);
  },[brands,inViewport,stageInitialized,anchored,reduce]);
  useEffect(()=>{
    if(!playing)return;
    const id=window.setTimeout(()=>setBrands(!brands),duration);
    return ()=>window.clearTimeout(id);
  },[brands,playing,duration]);
  const pick=(show:boolean)=>{if(!enabled)return;lock(show);setBrands(show)};
  const interact=()=>lock(true);
  const touch=useRef<{x:number;y:number}|null>(null);
  return <section className="pc-track" aria-label="Macron Health Care" id="welcome">
    <div className="pc-stop" id="brands" aria-hidden/>
    <div className="pc-hero" ref={frame} data-brands={brands} data-playing={playing} data-waiting={waiting||(!brands&&!photoReady)}
      style={{"--slide-time":duration+"ms","--scene-fade":FADE_MS+"ms"} as CSSProperties}
      onFocusCapture={e=>{if(e.target.matches(":focus-visible")&&!e.target.closest("[data-auto]"))setPaused(true)}}>
      <div className="pc-family pc-scene" aria-hidden={brands} inert={brands}
        onTouchStart={e=>{const t=e.touches[0];touch.current={x:t.clientX,y:t.clientY}}}
        onTouchEnd={e=>{const v=touch.current;touch.current=null;if(!v)return;const t=e.changedTouches[0];if(Math.abs(v.x-t.clientX)>50&&Math.abs(v.y-t.clientY)<35)pick(true)}}>
        <picture className="pc-family-picture">
          {c.image==="/care/family-2560.webp" && <source media="(max-width:640px)" srcSet="/care/family-1640.webp"/>}
          <img ref={photo} onLoad={()=>setPhotoReady(true)} onError={()=>setPhotoReady(true)}
            fetchPriority="high" src={c.image} srcSet={c.image==="/care/family-2560.webp"?"/care/family-1640.webp 1640w, /care/family-2560.webp 2560w":undefined} sizes="(max-width:1100px) 155vw,100vw" alt={c.alt}/>
        </picture>
        <div className="mc-boundary pc-first">
          <div className="pc-first-copy">
            <p className="pc-kicker">{name}</p>
            <h1><Headline text={c.headline}/></h1>
            {v.intro && <p className="pc-lede">{c.intro}</p>}
            {v.cta && <Link className="pc-cta" href={c.link}>{c.cta} <ArrowRight size={19}/></Link>}
          </div>
        </div>
      </div>
      {enabled && <div className="pc-brands pc-scene" aria-hidden={!brands} inert={!brands}>
        {models ? <Stage heading={c.brandTitle} button={c.view} active={brands&&inViewport&&stageInitialized} run={running} reduce={reduce} interact={interact}/> : <PhotoStage heading={c.brandTitle} items={featured} playing={running&&brands} interact={interact}/>}
      </div>}
      <div className="mc-boundary pc-bottom">
        {enabled?<div className="pc-tabs" role="group" aria-label="Choose a slide">
          <button type="button" className="pc-toggle pc-glass" data-auto disabled={waiting} aria-label={paused?"Play slideshow":"Pause slideshow"} onClick={()=>setPaused(!paused)}>
            {paused?<Play size={14} fill="currentColor"/>:<Pause size={14} fill="currentColor"/>}
          </button>
          {[c.navTitle,c.navBrands].map((tab,i)=>
            <button type="button" className="pc-tab" key={tab} aria-label={tab} aria-pressed={brands===!!i} onClick={()=>pick(!!i)}>
              <span>{tab}</span><i/>
            </button>)}
        </div>:<span/>}
        <a className="pc-glass pc-down" href={v.categories?"#portfolio":"/product-portfolio"} aria-label="Scroll to product portfolio"><ArrowDown size={20}/></a>
      </div>
    </div>
  </section>
}
