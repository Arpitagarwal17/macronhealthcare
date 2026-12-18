"use client";
import { productSlug } from "@/data/productUrls";
import {useRef,useEffect,useState} from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Play, Pause } from "lucide-react";
import { Turntable,Wave } from "./Studio";
import { packs } from "./Collection";
import { useSlides,useSwipe } from "./useSlides";

type Pack=typeof packs[number];
type ProductWindow=Window & {packPaint?:(angle:number)=>void};
type Slides=ReturnType<typeof useSlides>;
const period=7300;
const front=(n:number)=>((n%360)+540)%360-180;

function Model({pack,state}:{pack:Pack;state:Slides}){
  const iframe=useRef<HTMLIFrameElement>(null);
  const [ready,setReady]=useState(false);
  const poster=useRef<HTMLImageElement>(null);
  const input=useRef({hover:false,active:false,offset:0,drag:null as null|{x:number;angle:number},angle:pack.angle as number,goal:pack.angle as number,until:0});
  const live=useRef(state);
  live.current=state;
  const idle=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const release=()=>{
    clearTimeout(idle.current);
    const m=input.current;
    m.hover=false;m.drag=null;m.active=false;m.offset=0;m.until=0;
    live.current.setHold(false);
  };
  function touchModel(){
    clearTimeout(idle.current);
    live.current.setHold(true);
    idle.current=setTimeout(release,input.current.hover?6200:2700);
  }
  useEffect(()=>{
    let raf=0,previous=0,started=0,angleShown=Infinity,w=0,h=0,elapsed=0,shown=false;
    let observer:ResizeObserver|null=null;
    const m=input.current;
    // When WebGL is unavailable use a local turntable sequence rendered from the same meshes.
    const cache=new Map<number,HTMLImageElement>();
    let pending=-1,disposed=false;
    const fallback=(angle:number)=>{
      const idx=((Math.round((angle-pack.angle)/6)%60)+60)%60;
      if(pending===idx)return;
      pending=idx;
      if(idx===0){if(poster.current)poster.current.src="/packs/"+pack.id+"/stage.webp";return}
      let image=cache.get(idx);
      if(!image){
        image=new Image();image.src="/packs/"+pack.id+"/turns/"+idx+".webp";
        cache.set(idx,image);
      }
      const next=image;
      void next.decode().then(()=>{
        if(!disposed && poster.current && !shown && pending===idx)poster.current.src=next.src;
      }).catch(()=>{});
    };
    const loop=(now:number)=>{
      raf=requestAnimationFrame(loop);
      const s=live.current;
      if(!s.visible){previous=0;return}
      const target=iframe.current?.contentWindow as ProductWindow|null;
      const render=target?.packPaint;
      if(previous&&now-previous<23)return;
      const dt=previous?Math.min(85,now-previous):0;previous=now;
      if(!started){
        started=now;
        observer=new ResizeObserver(()=>{angleShown=Infinity});
        if(iframe.current)observer.observe(iframe.current);
        if(!s.reduced && !m.active && render)m.angle=pack.angle-s.direction*14;
      }
      if(s.running)elapsed+=dt;
      let next=m.goal;
      if(m.drag)next=m.goal;
      else if(m.hover){
        // Move around the vertical axis while hovering, with a second input from lateral motion.
        if(!s.reduced)m.goal+=dt*.056;
        next=m.goal+m.offset;
      }else if(m.until>now){next=m.goal}
      else{
        const drift=s.running&&!s.reduced?(pack.angle<0?1:-1)*(1-Math.cos(elapsed*.00091))*14:0;
        next=pack.angle+drift;
        m.goal=next;
      }
      const delta=front(next-m.angle);
      m.angle+=delta*((m.drag||s.reduced||Math.abs(delta)<.03)?1:1-Math.exp(-dt*(m.hover?.011:.0075)));
      if(!target||!render){
        if(m.hover||m.drag||m.until>now||now-started>1350)fallback(m.angle);
        return;
      }
      if(Math.abs(m.angle-angleShown)>.024||w!==target.innerWidth||h!==target.innerHeight){
        render(m.angle);angleShown=m.angle;w=target.innerWidth;h=target.innerHeight;
        if(!shown){shown=true;setReady(true)}
      }
    };
    raf=requestAnimationFrame(loop);
    return ()=>{disposed=true;cache.clear();clearTimeout(idle.current);cancelAnimationFrame(raf);observer?.disconnect()};
  },[pack]);
  const tap=()=>{
    const m=input.current;
    touchModel();m.hover=false;m.goal=m.angle+90;m.until=performance.now()+2180;
  };
  return <div className={"mc-model"+(ready?" mc-ready":"")}>
    <img ref={poster} className="mc-poster" src={"/packs/"+pack.id+"/stage.webp"} fetchPriority="high" alt={pack.name+" — "+pack.parts} draggable="false"/>
    <iframe ref={iframe} title={pack.name} src={"/packs/"+pack.id+"/index.html?inline"} aria-hidden tabIndex={-1}/>
    <button className="mc-turn" type="button" aria-label={"Rotate "+pack.name}
      onClick={e=>{if(e.detail===0||!input.current.active)tap()}}
      onPointerDown={e=>{
        if(e.pointerType!=="mouse"||e.button!==0){input.current.active=false;return}
        e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);
        const m=input.current;m.drag={x:e.clientX,angle:m.angle};m.hover=false;m.active=false;m.goal=m.angle;
        touchModel();
      }}
      onPointerMove={e=>{
        if(e.pointerType!=="mouse")return;
        const m=input.current;const box=e.currentTarget.getBoundingClientRect();
        if(m.drag){
          const dx=e.clientX-m.drag.x;
          if(Math.abs(dx)>3)m.active=true;
          if(m.active)m.goal=m.drag.angle+dx*.72;
        }else{
          if(!m.hover){m.goal=m.angle;m.hover=true}
          m.offset=((e.clientX-box.left)/box.width-.5)*65;
        }
        touchModel();
      }}
      onPointerUp={e=>{if(e.pointerType==="mouse"){input.current.drag=null;input.current.until=performance.now()+1300;touchModel()}}}
      onPointerLeave={e=>{if(e.pointerType==="mouse"&&!input.current.drag)release()}}
      onPointerCancel={release}/>
  </div>
}

export default function ProductSlider(){
  const s=useSlides(packs.length,period);
  const swipe=useSwipe(s.step);
  const active=packs[s.active];
  const aura=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const jump=()=>{
      const i=packs.findIndex(p=>"#"+p.id===location.hash);
      if(i>=0){s.select(i);document.getElementById("packs")?.scrollIntoView({block:"start"})}
    };
    jump();window.addEventListener("hashchange",jump);
    return ()=>window.removeEventListener("hashchange",jump);
  },[s.select]);
  return <section id="packs" ref={s.root} className={"mc-hero"+(s.direction<0?" mc-previous":"")+(s.running?" mc-running":"")}
    aria-label="Featured products" aria-roledescription="carousel" onKeyDown={s.keys}
    onFocusCapture={e=>{if(e.target.matches(":focus-visible")&&!e.target.closest("[data-play]"))s.pause()}}
    onPointerMove={e=>{
      if(!aura.current||s.reduced||e.pointerType!=="mouse")return;
      const rect=e.currentTarget.getBoundingClientRect();
      aura.current.style.setProperty("--px",((e.clientX-rect.left)/rect.width-.5)*46+"px");
      aura.current.style.setProperty("--py",((e.clientY-rect.top)/rect.height-.5)*29+"px");
    }}>
    <div className="mc-light" ref={aura} aria-hidden="true"/>
    <Wave/>
    <div className="mc-floor" aria-hidden="true"/>
    <div className="mc-boundary mc-showcase">
      <div className="mc-slides" {...swipe}>
        <div className="mc-copy" aria-live={s.auto?"off":"polite"} aria-atomic="true">
          <div key={active.id} className="mc-caption">
            <h1><span>{active.brand}</span> <span>{active.form}</span></h1>
          </div>
          <Link key={"go-"+active.id} draggable={false} href={"/product-portfolio/"+productSlug(active.slug)}
            className="mc-button" aria-label={"View product, "+active.name} prefetch={false}>View product <ArrowRight size={19}/></Link>
        </div>
        <div className="mc-studio" data-product={active.id}>
          <Turntable/>
          {packs.map((p,i)=><div key={p.id} className={"mc-pack mc-"+p.id+(s.active===i?" mc-on":"")} aria-hidden={s.active!==i}>
            {s.active===i?<Model pack={p} state={s}/>:<div className="mc-model"><img className="mc-poster" alt="" draggable={false} src={"/packs/"+p.id+"/stage.webp"}/></div>}
          </div>)}
        </div>
      </div>
      <div className="mc-rail">
        <div className="mc-selector" role="group" aria-label="Select a product">
          {packs.map((p,i)=><button key={p.id} type="button" aria-pressed={s.active===i}
            aria-label={"Show "+p.name} onClick={()=>s.select(i)}>
            <span>0{i+1}</span>{p.nav}
            {s.active===i&&s.running&&<i key={s.cycle} style={{animationDuration:period+"ms"}}/>}
          </button>)}
        </div>
        <div className="mc-controls">
          <button type="button" aria-label="Previous product" onClick={()=>s.step(-1)}><ArrowLeft size={21}/></button>
          <button type="button" data-play aria-label={s.auto?"Pause slideshow":"Play slideshow"} onClick={s.toggle}>
            {s.auto?<Pause size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}
          </button>
          <button type="button" aria-label="Next product" onClick={()=>s.step(1)}><ArrowRight size={21}/></button>
        </div>
      </div>
    </div>
  </section>
}