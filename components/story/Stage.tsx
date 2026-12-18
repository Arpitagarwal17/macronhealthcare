"use client";
import {useEffect,useRef,useState} from "react";
import type {PointerEvent as ReactPointerEvent} from "react";
import {ArrowRight,ChevronLeft,ChevronRight} from "lucide-react";
import Link from "next/link";
import {packs} from "./Collection";

const brands=[packs[0],packs[2],packs[1]];
const cycle=(v:number)=>(v%3+3)%3;
const wrap=(v:number)=>((v%360)+540)%360-180;
type Art={draw:(v:number,spins:number[])=>number[][];dispose:()=>void};
type Factory=(canvas:HTMLCanvasElement)=>Promise<Art>;
declare global {interface Window {macronStage?:Factory}}
let loader:Promise<Factory>|undefined;
function loadFactory(webgl:boolean){
  if(window.macronStage)return Promise.resolve(window.macronStage);
  return loader??=new Promise((resolve,reject)=>{
    const s=document.createElement("script");
    s.src=webgl?"/care/brands.js":"/care/turntable.js";
    s.onload=()=>window.macronStage?resolve(window.macronStage):reject();
    s.onerror=()=>reject();
    document.head.append(s);
  });
}
import {Title} from "./Headline";
type Props={heading:string;button:string;active:boolean;run:boolean;reduce:boolean;interact:()=>void};
type Drag={id:number;x:number;y:number;which:number;angle:number;turn:number;dragged:boolean};
export default function Stage({heading,button,active,run,reduce,interact}:Props){
  const [selected,select]=useState(1);
  const [ready,setReady]=useState(false);
  const art=useRef<HTMLCanvasElement>(null);
  const props=useRef({active,run,reduce});
  props.current={active,run,reduce};
  const model=useRef({
    turn:1,target:1,from:1,start:0,duration:0,spins:[0,0,0],dest:[0,0,0],hover:-1,hold:0,
    until:0,moving:null as Drag|null,boxes:[] as number[][],dirty:true
  });
  const state=model.current;
  const wake=useRef<(()=>void)|null>(null);
  function choose(n:number){
    interact();
    const now=performance.now();
    state.from=state.turn;state.start=now;
    state.duration=420+535*Math.min(1.3,Math.abs(n-state.turn));
    state.target=n;select(cycle(n));
    state.until=now+5500;
    state.hold=0;
    state.dest.fill(0);state.hover=-1;
    if(reduce)state.turn=n;
    state.dirty=true;
  }
  useEffect(()=>{
    if(active){state.until=performance.now()+5350;state.dirty=true;wake.current?.()}
    else{
      state.hover=-1;state.hold=0;state.moving=null;
      state.dest.fill(0);state.spins.fill(0);state.turn=state.target=1;select(1);
    }
  },[active,state]);
  useEffect(()=>{
    if(run)state.until=performance.now()+5350;
  },[run,state]);

  useEffect(()=>{
    let stopped=false,scene:Art|undefined,raf=0;
    const canvas=art.current!;
    const lost=()=>{setReady(false);scene?.dispose();scene=undefined};
    canvas.addEventListener("webglcontextlost",lost);
    const resize=new ResizeObserver(()=>{state.dirty=true});
    resize.observe(canvas);
    let loading=false;
    const init=async()=>{
      loading=true;
      try{
        const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"high-performance"});
        const create=await loadFactory(!!gl);
        if(stopped)return;
        const next=await create(canvas);
        if(stopped){next.dispose();return}
        scene=next;state.dirty=true;state.until=performance.now()+5350;
        wake.current?.();
      }catch{if(!stopped)setReady(false)}
    };
    let then=0,painted=false;
    function draw(now:number){
      if(stopped)return;
      raf=0;
      const {active,run,reduce}=props.current;
      if(!active||document.hidden||!scene)return;
      raf=requestAnimationFrame(draw);
      const dt=Math.min(75,now-then);then=now;
      if(!run||state.moving||state.hover!==-1)state.until=Math.max(state.until,now+2600);
      if(scene&&painted&&run&&now>=state.until&&!state.moving&&state.hover===-1){
        state.from=state.turn;state.start=now;state.duration=1370;
        state.target++;
        select(cycle(state.target));state.until=now+5500;
      }
      let change=state.dirty;
      if(!state.moving&&state.turn!==state.target){
        const t=reduce?1:Math.max(0,Math.min(1,(now-state.start)/Math.max(1,state.duration)));
        const phase=.5-.5*Math.cos(Math.PI*t);
        state.turn=t===1?state.target:state.from+(state.target-state.from)*phase;
        change=true;
      }
      for(let i=0;i<3;i++){
        if(state.moving?.which===i)continue;
        if(!state.moving&&i===state.hover&&!reduce&&run)state.dest[i]+=dt*.035;
        else if(state.hold<now&&i!==state.hover)state.dest[i]=0;
        const diff=wrap(state.dest[i]-state.spins[i]);
        if(Math.abs(diff)>.025){state.spins[i]+=diff*(reduce?1:1-Math.exp(-dt*.011));change=true}
      }
      if(!scene||!change)return;
      try{
        state.boxes=scene.draw(state.turn,state.spins);state.dirty=false;
        if(!painted){painted=true;state.until=performance.now()+5350;setReady(true)}
      }catch{lost()}
    }
    // Keep rendering and model decoding out of the family slide and normal page scroll.
    wake.current=()=>{
      if(!props.current.active||stopped)return;
      if(!loading)void init();
      if(scene&&!raf)raf=requestAnimationFrame(draw);
    };
    wake.current();
    return ()=>{stopped=true;wake.current=null;cancelAnimationFrame(raf);resize.disconnect();scene?.dispose();canvas.removeEventListener("webglcontextlost",lost)};
  },[state]);

  function hit(e:ReactPointerEvent){
    const b=art.current!.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
    if(!ready||!state.boxes.length)return -1;
    return [0,1,2].sort((a,b)=>state.boxes[b][4]-state.boxes[a][4]).find(i=>{
      const [l,t,w,h]=state.boxes[i];return x>=l&&x<=l+w&&y>=t&&y<=t+h;
    })??-1;
  }
  function down(e:ReactPointerEvent<HTMLDivElement>){
    if(!e.isPrimary||e.button!==0)return;
    interact();
    const which=hit(e);
    state.moving={id:e.pointerId,x:e.clientX,y:e.clientY,which,dragged:false,angle:state.spins[which]||0,turn:state.turn};
    state.hover=-1;e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.held="true";
  }
  function move(e:ReactPointerEvent<HTMLDivElement>){
    const d=state.moving;
    if(!d){
      if(e.pointerType==="mouse"&&Math.abs(e.movementX)+Math.abs(e.movementY)>0){
        const h=hit(e);
        if(h!==state.hover){
          state.hover=h;
          if(h>=0){interact();state.dest[h]=state.spins[h]}
        }
      }
      return;
    }
    if(d.id!==e.pointerId)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.dragged&&(Math.abs(dx)<5||Math.abs(dy)>Math.abs(dx)*1.15))return;
    d.dragged=true;
    const width=e.currentTarget.clientWidth;
    if(d.which!==-1){
      state.spins[d.which]=state.dest[d.which]=d.angle+dx*360/Math.max(210,width*.41);
    }else{
      const amount=-dx/(width*.39);
      state.turn=d.turn+Math.max(-1,Math.min(1,amount));
    }
    state.dirty=true;
  }
  function release(e:ReactPointerEvent<HTMLDivElement>){
    const d=state.moving;
    if(!d||d.id!==e.pointerId)return;
    state.moving=null;state.hover=-1;delete e.currentTarget.dataset.held;
    state.until=performance.now()+5800;
    const dx=e.clientX-d.x;
    if(d.which!==-1){
      if(state.turn!==state.target){
        state.from=state.turn;state.start=performance.now();state.duration=690;
      }
      if(!d.dragged&&e.type==="pointerup"){
        const shift=cycle(d.which-cycle(state.target)+1)-1;
        if(shift){choose(state.target+shift);return}
        state.dest[d.which]=state.spins[d.which]+90;
      }
      state.hold=performance.now()+2100;
    }else{
      const shift=d.dragged&&e.type==="pointerup"&&Math.abs(dx)>22?-Math.sign(dx):0;
      choose(Math.round(d.turn)+shift);
    }
  }
  const back=()=>choose(state.target-1),next=()=>choose(state.target+1);
  return <div className="pc-stage" role="region" aria-roledescription="carousel" aria-label="Featured brands"
    onKeyDown={e=>{if(!active)return;if(e.key==="ArrowLeft"){e.preventDefault();back()}else if(e.key==="ArrowRight"){e.preventDefault();next()}}}>
    <div className="pc-stage-wrap">
      <div className="pc-stage-heading"><h2><Title text={heading}/></h2></div>
      <div className="pc-plate" data-ready={ready}
        onPointerDown={down} onPointerMove={move} onPointerUp={release} onLostPointerCapture={release} onPointerCancel={release}
        onPointerLeave={()=>{state.hover=-1}} onDragStart={e=>e.preventDefault()}>
        <picture className="pc-backup">
          <source media="(max-width:720px) and (orientation:portrait)" srcSet={"/care/stage-small"+selected+".webp"}/>
          <img src={"/care/stage"+selected+".webp"} alt="Hepta-Mac, Lycron and Macron Oil on a circular display" draggable={false} fetchPriority="low"/>
        </picture>
        <canvas ref={art} role="img" aria-label="Hepta-Mac, Lycron and Macron Oil" />
      </div>
      <div className="pc-product-nav">
        <button onClick={back} className="pc-glass" aria-label="Previous product"><ChevronLeft size={25}/></button>
        <Link prefetch={false} className="pc-product-link" href="/product-portfolio" aria-label="View product portfolio">{button} <ArrowRight aria-hidden size={19}/></Link>
        <button onClick={next} className="pc-glass" aria-label="Next product"><ChevronRight size={25}/></button>
      </div>
      <span className="sr-only" aria-live={run?"off":"polite"}>{brands[selected].name} in front</span>
    </div>
  </div>
}
