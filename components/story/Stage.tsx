"use client";
import {useEffect,useRef,useState} from "react";
import type {PointerEvent as ReactPointerEvent} from "react";
import {homeSrcSet} from "@/lib/homeImages";
import {startWorkerStage} from "./workerStage";
import {initialPose,startMotion,type Driver,type MotionEvent,type StageArt as Art,type StageFrame} from "./stageMotion";
import {packs} from "./Collection";

const brands=[packs[0],packs[2],packs[1]];
const TAP_MS=450;
const cycle=(v:number)=>(v%3+3)%3;
type Factory=(canvas:HTMLCanvasElement,compact?:boolean)=>Promise<Art>;
// Let the browser process input and paint the still between the WebGL
// context, renderer setup and uploading the first full-resolution frame.
const nextPaint=()=>new Promise<void>(resolve=>{
  requestAnimationFrame(()=>window.setTimeout(resolve,0));
});
declare global {interface Window {macronStage?:Factory;macronTurntable?:Factory}}
const loaders:Partial<Record<"macronStage"|"macronTurntable",Promise<Factory>>>={};
function loadFactory(webgl:boolean){
  const key=webgl?"macronStage":"macronTurntable";
  if(window[key])return Promise.resolve(window[key]);
  return loaders[key]??=new Promise<Factory>((resolve,reject)=>{
    const s=document.createElement("script");
    s.src=webgl?"/care/brands.js?v=3":"/care/turntable.js?v=3";
    s.onload=()=>window[key]?resolve(window[key]):reject();
    s.onerror=()=>reject();
    document.head.append(s);
  }).catch(error=>{delete loaders[key];throw error});
}
type MousePoint=Pick<PointerEvent,"clientX"|"clientY">;
type Props={active:boolean;run:boolean;reduce:boolean};
function hit(point:MousePoint,canvas:HTMLCanvasElement,boxes:number[][],front:number){
  const b=canvas.getBoundingClientRect();
  if(!b.width||!b.height)return -1;
  const x=(point.clientX-b.left)/b.width,y=(point.clientY-b.top)/b.height;
  // A press can land on the still preview while the model files are in flight.
  // The three posters share the same left / front / right positions.
  if(!boxes.length){
    const narrow=b.width/b.height<1.6;
    if(x>=.34&&x<=.66&&y>=(narrow ? .30 : .21)&&y<=(narrow ? .72 : .77))return cycle(front);
    if((x<.34||x>.66)&&x>=.15&&x<=.85&&y>=(narrow ? .22 : .14)&&y<=(narrow ? .58 : .62))
      return cycle(front+(x<.34?-1:1));
    return -1;
  }
  let nearest=-1,depth=-Infinity;
  boxes.forEach(([l,t,w,h,z],i)=>{
    // The Lycron blister projects slightly past the carton's right and bottom edges.
    const lip=i===1 ? .025 : 0;
    if(z>depth&&x>=l&&x<=l+w+lip*.4&&y>=t&&y<=t+h+lip){nearest=i;depth=z}
  });
  return nearest;
}
type Drag={id:number;x:number;y:number;dragged:boolean;touch:boolean;started:number;width:number};
export default function Stage({active,run,reduce}:Props){
  const [selected,select]=useState(1);
  const [layer,setLayer]=useState<"poster"|"main"|"quick">("poster");
  const art=useRef<HTMLCanvasElement>(null);
  const workerHost=useRef<HTMLSpanElement>(null);
  const quick=useRef<HTMLCanvasElement>(null);
  const props=useRef({active,run,reduce});
  props.current={active,run,reduce};
  const send=useRef<(event:MotionEvent)=>void>(()=>{});
  const begin=useRef<()=>void>(()=>{});
  const state=useRef({
    pose:initialPose(),boxes:[] as number[][],drag:null as Drag|null,
    mouse:null as MousePoint|null, hover:-1,
  }).current;
  function which(point:MousePoint){
    return hit(point,art.current!,state.boxes,state.pose.target);
  }
  function updateHover(point:MousePoint|null){
    state.mouse=point;
    const next=point?which(point):-1;
    if(next===state.hover)return;
    state.hover=next;
    send.current({type:"hover",which:next});
  }
  useEffect(()=>{
    if(active)begin.current();
    else{
      state.drag=null;
      updateHover(null);
      if(art.current?.parentElement)delete art.current.parentElement.dataset.held;
    }
    send.current({type:"playback",value:{active:active&&!document.hidden,run,reduce}});
  },[active,run,reduce,state]);

  useEffect(()=>{
    const canvas=art.current!, backup=quick.current!;
    const section=canvas.closest(".pc-brands")??canvas;
    let stopped=false,loading=false,ready=false,driver:Driver|undefined;
    const pending:MotionEvent[]=[];
    const size=()=>({width:canvas.clientWidth,height:canvas.clientHeight,ratio:window.devicePixelRatio});
    const playback=()=>({...props.current,active:props.current.active&&!document.hidden});
    const show=(frame:StageFrame,mode:"quick"|"main")=>{
      if(stopped)return;
      const previous=state.pose.target;
      state.boxes=frame.boxes;
      state.pose={...frame.pose,spins:[...frame.pose.spins]};
      if(!ready||frame.pose.target!==previous)select(cycle(frame.pose.target));
      if(!ready){ready=true;setLayer(mode);}
      if(state.mouse&&!state.drag)updateHover(state.mouse);
    };
    function attach(next:Driver){
      if(stopped){next.dispose();return}
      driver=next;
      for(const event of pending)driver.send(event);
      pending.length=0;
    }
    function lose(){
      if(stopped)return;
      driver?.dispose();
      driver=undefined;ready=false;
      setLayer("poster");
    }
    async function local(preview=false){
      if(stopped)return;
      try{
        const gl=!preview&&canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"high-performance"});
        const create=await loadFactory(!!gl);
        if(stopped)return;
        await nextPaint();
        if(stopped)return;
        const next=await create(preview?backup:canvas,preview);
        if(stopped){next.dispose();return}
        await nextPaint();
        if(stopped){next.dispose();return}
        attach(startMotion(next,state.pose,playback(),frame=>show(frame,preview?"quick":"main"),()=>{
          lose();
          if(!preview)void local(true);
        }));
      }catch{if(!preview)void local(true)}
    }
    function lost(){lose();void local(true);}
    canvas.addEventListener("webglcontextlost",lost);
    function start(){
      if(loading||stopped||document.hidden)return;
      loading=true;
      const next=startWorkerStage(workerHost.current!,size(),state.pose,playback(),
        frame=>show(frame,"main"),()=>{lose();void local()});
      if(next)attach(next);
      else void local();
    }
    begin.current=start;
    send.current=event=>{
      if(driver)driver.send(event);
      else if(loading&&event.type!=="playback"&&event.type!=="resize")pending.push(event);
    };
    const resize=new ResizeObserver(()=>driver?.send({type:"resize",value:size()}));
    resize.observe(canvas);
    // Start on navigation intent, so scrolling and scene preparation overlap.
    // A history restore can leave the anchor in the URL before layout settles.
    function restore(){
      if(props.current.active||location.hash==="#brands"||location.hash==="#packs")start();
      driver?.send({type:"playback",value:playback()});
    }
    const jump=document.querySelector<HTMLAnchorElement>('a[href="#brands"]');
    jump?.addEventListener("pointerenter",start);
    jump?.addEventListener("pointerdown",start);
    jump?.addEventListener("focus",start);
    const approach=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)&&!document.hidden){
        approach.disconnect();
        start();
      }
    },{rootMargin:"0px 0px -2px"});
    approach.observe(section);
    window.addEventListener("pageshow",restore);
    window.addEventListener("hashchange",restore);
    document.addEventListener("visibilitychange",restore);
    restore();
    return ()=>{
      stopped=true;
      send.current=()=>{};begin.current=()=>{};
      driver?.dispose();
      approach.disconnect();resize.disconnect();
      jump?.removeEventListener("pointerenter",start);
      jump?.removeEventListener("pointerdown",start);
      jump?.removeEventListener("focus",start);
      canvas.removeEventListener("webglcontextlost",lost);
      window.removeEventListener("pageshow",restore);
      window.removeEventListener("hashchange",restore);
      document.removeEventListener("visibilitychange",restore);
    };
  },[state]);

  function trackMouse(e:ReactPointerEvent<HTMLDivElement>){
    if(e.pointerType==="mouse"&&!state.drag)updateHover({clientX:e.clientX,clientY:e.clientY});
  }
  function down(e:ReactPointerEvent<HTMLDivElement>){
    if(!e.isPrimary||e.button!==0)return;
    begin.current();
    const touch=e.pointerType==="touch"||e.pointerType==="pen";
    state.drag={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false,touch,started:performance.now(),width:e.currentTarget.clientWidth};
    updateHover(null);
    send.current({type:"hold",which:which(e),touch});
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.held="true";
  }
  function move(e:ReactPointerEvent<HTMLDivElement>){
    const d=state.drag;
    if(!d){trackMouse(e);return}
    if(d.id!==e.pointerId)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.dragged&&(Math.abs(dx)<5||Math.abs(dy)>Math.abs(dx)*1.15))return;
    d.dragged=true;
    send.current({type:"drag",dx,width:d.width});
  }
  function release(e:ReactPointerEvent<HTMLDivElement>){
    const d=state.drag;
    if(!d||d.id!==e.pointerId)return;
    state.drag=null;
    delete e.currentTarget.dataset.held;
    const dx=e.clientX-d.x;
    const released=e.type==="pointerup";
    send.current({type:"release",tap:released&&!d.dragged&&(!d.touch||performance.now()-d.started<TAP_MS),
      swipe:released&&d.dragged&&Math.abs(dx)>22?Math.sign(dx):0});
    if(released)trackMouse(e);
  }
  return <>
    <div className="pc-plate" tabIndex={0} role="group"
      aria-label="Rotate products" aria-keyshortcuts="ArrowLeft ArrowRight Space"
      onFocus={()=>begin.current()}
      onKeyDown={e=>{
        if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;
        e.preventDefault();
        begin.current();
        send.current({type:"step",by:e.key==="ArrowLeft"?-1:1});
      }} data-ready={layer!=="poster"} data-layer={layer}
      onPointerEnter={trackMouse} onPointerDown={down} onPointerMove={move} onPointerUp={release}
      onLostPointerCapture={release} onPointerCancel={e=>{updateHover(null);release(e)}}
      onPointerLeave={()=>updateHover(null)} onDragStart={e=>e.preventDefault()}>
      <picture className="pc-backup">
        <source media="(max-width:720px) and (orientation:portrait)" sizes="100vw"
          srcSet={homeSrcSet("/care/stage-small1.webp") ?? "/care/stage-small1.webp"}/>
        <img src="/care/stage1.webp" srcSet={homeSrcSet("/care/stage1.webp")}
          sizes="(max-width:960px) 96vw, (orientation:portrait) 960px, (max-width:1524px) 84vw, 1280px"
          alt="Hepta-Mac, Lycron and Macron Oil on a circular display" draggable={false} fetchPriority="low"/>
      </picture>
      <canvas ref={quick} className="pc-quick" aria-hidden="true"/>
      <canvas ref={art} className="pc-main" role="img" aria-label="Hepta-Mac, Lycron and Macron Oil" />
      <span ref={workerHost} aria-hidden="true" className="pc-render-surface" />
    </div>
    <span className="sr-only" aria-live={run?"off":"polite"}>{brands[selected].name} in front</span>
  </>
}
