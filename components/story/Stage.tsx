"use client";
import {useEffect,useRef,useState} from "react";
import type {PointerEvent as ReactPointerEvent,RefObject} from "react";
import {ArrowRight,ChevronLeft,ChevronRight} from "lucide-react";
import Link from "next/link";
import {packs} from "./Collection";
import {Title} from "./Headline";

const brands=[packs[0],packs[2],packs[1]];
const DEGREES_PER_MS=360/7200;
const TAP_MS=450;
const cycle=(v:number)=>(v%3+3)%3;
const wrap=(v:number)=>((v%360)+540)%360-180;
// The same pack appears every three positions. Take the shortest route even
// when someone picks a different pack in the middle of a slide.
const nearestTurn=(turn:number,which:number)=>which+3*Math.round((turn-which)/3);
type Art={draw:(v:number,spins:number[])=>number[][];dispose:()=>void;frameDegrees?:number};
type Factory=(canvas:HTMLCanvasElement,compact?:boolean)=>Promise<Art>;
declare global {interface Window {macronStage?:Factory;macronTurntable?:Factory}}
const loaders:Partial<Record<"macronStage"|"macronTurntable",Promise<Factory>>>={};
function loadFactory(webgl:boolean){
  const key=webgl?"macronStage":"macronTurntable";
  if(window[key])return Promise.resolve(window[key]);
  return loaders[key]??=new Promise<Factory>((resolve,reject)=>{
    const s=document.createElement("script");
    s.src=webgl?"/care/brands.js":"/care/turntable.js";
    s.onload=()=>window[key]?resolve(window[key]):reject();
    s.onerror=()=>reject();
    document.head.append(s);
  }).catch(error=>{delete loaders[key];throw error});
}
type MousePoint=Pick<PointerEvent,"clientX"|"clientY">;
type Props={heading:string;button:string;showing:boolean;inViewport:boolean;run:boolean;reduce:boolean;interact:()=>void;mouse:RefObject<MousePoint|null>};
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
type Drag={id:number;x:number;y:number;which:number;angle:number;turn:number;dragged:boolean;touch:boolean;started:number};
export default function Stage({heading,button,showing,inViewport,run,reduce,interact,mouse}:Props){
  const active=showing&&inViewport;
  const [selected,select]=useState(1);
  const [layer,setLayer]=useState<"poster"|"main"|"quick">("poster");
  const art=useRef<HTMLCanvasElement>(null);
  const quick=useRef<HTMLCanvasElement>(null);
  const props=useRef({active,run,reduce,interact});
  props.current={active,run,reduce,interact};
  const model=useRef({
    turn:1,target:1,from:1,start:0,duration:0,spins:[0,0,0],hover:-1,holdUntil:[0,0,0],pinned:false,
    until:0,moving:null as Drag|null,boxes:[] as number[][],dirty:true,
    mouse:null as MousePoint|null,checkHover:false
  });
  const state=model.current;
  const wake=useRef<(()=>void)|null>(null);
  function choose(n:number){
    interact();
    const now=performance.now();
    state.from=state.turn;state.start=now;
    state.duration=420+535*Math.min(1.3,Math.abs(n-state.turn));
    state.target=n;select(cycle(n));
    // A deliberate selection takes priority over automatic slide changes.
    state.pinned=true;
    state.holdUntil.fill(0);clearHover();
    if(reduce)state.turn=n;
    state.dirty=true;
  }
  useEffect(()=>{
    if(active){
      // Some browsers only emit pointerenter when the fade ends. Test a mouse
      // already resting over the intro on the very first product frame.
      if(mouse.current&&!state.moving){state.mouse=mouse.current;state.checkHover=true}
      state.until=performance.now()+5350;state.dirty=true;wake.current?.();
    }
    else{
      clearHover();state.moving=null;
      if(art.current?.parentElement)delete art.current.parentElement.dataset.held;
      // Scrolling away or switching tabs should only suspend the animation.
      if(!showing){
        state.boxes=[];state.pinned=false;state.holdUntil.fill(0);
        state.spins.fill(0);state.turn=state.target=1;select(1);
      }
    }
  },[active,showing,state,mouse]);
  useEffect(()=>{
    if(run)state.until=performance.now()+5350;
  },[run,state]);

  useEffect(()=>{
    let stopped=false,scene:Art|undefined,raf=0,backupTimer=0;
    const canvas=art.current!;
    const backup=quick.current!;
    let loading=false,loadingQuick=false,mainReady=false,painted=false,shown=false;
    function present(){
      if(shown||!state.boxes.length)return;
      // Keep the sharp still image until the first interaction if WebGL is late.
      if(!mainReady&&!state.moving&&state.hover<0&&state.turn===1&&state.spins.every(v=>v===0))return;
      setLayer(mainReady?"main":"quick");
      shown=true;
    }
    function install(next:Art,main:boolean){
      if(stopped||(!main&&mainReady)){next.dispose();return}
      // Draw the initial view behind the photo. Promote the full scene at the
      // current angles so a drag that began on the lighter frames continues.
      let boxes:number[][];
      try{boxes=next.draw(state.turn,state.spins)}
      catch(error){next.dispose();throw error}
      if(main)window.clearTimeout(backupTimer);
      scene?.dispose();
      scene=next;mainReady=main;painted=boxes.length>0;shown=false;
      state.boxes=boxes;state.dirty=true;state.checkHover=!!state.mouse;
      state.until=performance.now()+5350;
      present();
      wake.current?.();
    }
    async function prepareQuick(){
      if(stopped||loadingQuick||mainReady||scene)return;
      loadingQuick=true;
      try{
        const create=await loadFactory(false);
        if(!stopped&&!mainReady)install(await create(backup,true),false);
      }catch{/* The static product image remains available. */}
      finally{loadingQuick=false}
    }
    function lost(){
      scene?.dispose();scene=undefined;mainReady=false;setLayer("poster");
      void prepareQuick();
    }
    canvas.addEventListener("webglcontextlost",lost);
    const resize=new ResizeObserver(()=>{state.dirty=true;state.checkHover=true});
    resize.observe(canvas);
    const init=async()=>{
      loading=true;
      // On slow connections prepare a smaller, interactive turntable in parallel.
      backupTimer=window.setTimeout(prepareQuick,1100);
      try{
        const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"high-performance"});
        const create=await loadFactory(!!gl);
        if(!stopped)install(await create(canvas),true);
      }catch{void prepareQuick()}
    };
    let then=0;
    const rotating=[false,false,false];
    function draw(now:number){
      if(stopped)return;
      raf=0;
      const {active,run,reduce}=props.current;
      if(!active||document.hidden||!scene)return;
      raf=requestAnimationFrame(draw);
      const dt=Math.min(75,now-then);then=now;
      // Resolve the first hover even if the mouse stopped before the models loaded.
      if(state.checkHover&&state.mouse&&!state.moving){
        state.checkHover=false;
        const h=hit(state.mouse,canvas,state.boxes,state.target);
        if(h!==state.hover){
          state.hover=h;
          if(h>=0)props.current.interact();
        }
      }
      if(!run||state.moving||state.hover!==-1)state.until=Math.max(state.until,now+2600);
      if(!state.pinned&&painted&&run&&now>=state.until&&!state.moving&&state.hover===-1){
        state.from=state.turn;state.start=now;state.duration=1370;
        state.target++;
        select(cycle(state.target));state.until=now+5500;
      }
      const projectionChanged=state.dirty||state.turn!==state.target;
      let change=state.dirty;
      if(!state.moving&&state.turn!==state.target){
        const t=reduce?1:Math.max(0,Math.min(1,(now-state.start)/Math.max(1,state.duration)));
        const phase=.5-.5*Math.cos(Math.PI*t);
        state.turn=t===1?state.target:state.from+(state.target-state.from)*phase;
        change=true;
      }
      // Hand rotation to the nearest pack halfway through a slide. Hovering
      // or holding a side pack previews it independently of the center.
      const center=cycle(Math.round(state.turn));
      const grip=state.moving;
      const preview=grip ? (grip.touch&&!grip.dragged ? grip.which : -1) : state.hover;
      for(let i=0;i<3;i++){
        const manual=grip?.which===i&&(grip.dragged||!grip.touch);
        const spin=run&&!reduce&&!manual&&(i===center||i===preview);
        if(spin){
          // A frame-based renderer needs a whole step to show motion immediately.
          state.spins[i]+=Math.max(dt*DEGREES_PER_MS,rotating[i] ? 0 : scene.frameDegrees??0);
          change=true;
        }else if(i!==center&&i!==cycle(state.target)&&grip?.which!==i&&state.holdUntil[i]<now){
          // Bring the outgoing label back into view without snapping it around.
          const diff=wrap(-state.spins[i]);
          if(Math.abs(diff)>.025){
            const step=Math.min(Math.abs(diff)*(1-Math.exp(-dt*.009)),dt*.24);
            state.spins[i]+=reduce ? diff : Math.sign(diff)*step;
            change=true;
          }
        }
        rotating[i]=spin;
      }
      if(!change)return;
      try{
        state.boxes=scene.draw(state.turn,state.spins);state.dirty=false;
        if(projectionChanged&&state.mouse)state.checkHover=true;
        if(!painted){painted=true;state.until=performance.now()+5350}
        present();
      }catch{lost()}
    }
    // Only schedule continuous animation for the active stage.
    wake.current=()=>{
      if(stopped)return;
      if(!loading)void init();
      if(props.current.active&&scene&&!raf)raf=requestAnimationFrame(draw);
    };
    if(props.current.active)wake.current();
    return ()=>{stopped=true;wake.current=null;window.clearTimeout(backupTimer);cancelAnimationFrame(raf);resize.disconnect();scene?.dispose();canvas.removeEventListener("webglcontextlost",lost)};
  },[state]);

  // Use the whole introduction on phones and desktops. Animation stays
  // suspended until the product slide is actually on screen.
  useEffect(()=>{
    if(active||!run)return;
    // Let the intro start its countdown before creating a graphics context.
    const timer=window.setTimeout(()=>wake.current?.(),0);
    return ()=>window.clearTimeout(timer);
  },[active,run]);

  function clearHover(){
    state.mouse=null;state.checkHover=false;state.hover=-1;
  }
  function trackMouse(e:ReactPointerEvent<HTMLDivElement>){
    if(e.pointerType!=="mouse"||state.moving)return;
    state.mouse={clientX:e.clientX,clientY:e.clientY};
    state.checkHover=true;
  }
  function down(e:ReactPointerEvent<HTMLDivElement>){
    if(!e.isPrimary||e.button!==0)return;
    interact();
    const which=hit(e,art.current!,state.boxes,state.target);
    const touch=e.pointerType==="touch"||e.pointerType==="pen";
    state.moving={id:e.pointerId,x:e.clientX,y:e.clientY,which,dragged:false,angle:state.spins[which]||0,turn:state.turn,touch,started:performance.now()};
    clearHover();e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.held="true";
  }
  function move(e:ReactPointerEvent<HTMLDivElement>){
    const d=state.moving;
    if(!d){trackMouse(e);return}
    if(d.id!==e.pointerId)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.dragged&&(Math.abs(dx)<5||Math.abs(dy)>Math.abs(dx)*1.15))return;
    if(!d.dragged&&d.which!==-1)d.angle=state.spins[d.which];
    d.dragged=true;
    const width=e.currentTarget.clientWidth;
    if(d.which!==-1){
      state.spins[d.which]=d.angle+dx*360/Math.max(210,width*.41);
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
    const released=e.type==="pointerup";
    if(d.which!==-1&&released&&!d.dragged&&(!d.touch||performance.now()-d.started<TAP_MS)){
      choose(nearestTurn(d.turn,d.which));
      return;
    }
    if(d.which===-1&&released&&d.dragged&&Math.abs(dx)>22){
      choose(Math.round(d.turn)-Math.sign(dx));
      return;
    }
    if(state.turn!==state.target){
      state.from=state.turn;state.start=performance.now();state.duration=690;
    }
    if(d.which!==-1)state.holdUntil[d.which]=performance.now()+2100;
    if(released)trackMouse(e);
  }
  const back=()=>choose(state.target-1),next=()=>choose(state.target+1);
  return <div className="pc-stage" role="region" aria-roledescription="carousel" aria-label="Featured brands"
    onKeyDown={e=>{if(!active)return;if(e.key==="ArrowLeft"){e.preventDefault();back()}else if(e.key==="ArrowRight"){e.preventDefault();next()}}}>
    <link rel="preload" href="/care/brands.js" as="script" fetchPriority="low"/>
    <link rel="preload" href="/care/hepta.bin" as="fetch" crossOrigin="anonymous" fetchPriority="low"/>
    <link rel="preload" href="/care/lycron-stage.bin" as="fetch" crossOrigin="anonymous" fetchPriority="low"/>
    <div className="pc-stage-wrap" onTransitionEnd={e=>{
      if(e.target===e.currentTarget&&e.propertyName==="transform")state.checkHover=true;
    }}>
      <div className="pc-stage-heading"><h2><Title text={heading}/></h2></div>
      <div className="pc-plate" data-ready={layer!=="poster"} data-layer={layer}
        onPointerEnter={trackMouse} onPointerDown={down} onPointerMove={move} onPointerUp={release}
        onLostPointerCapture={release} onPointerCancel={e=>{clearHover();release(e)}}
        onPointerLeave={clearHover} onDragStart={e=>e.preventDefault()}>
        <picture className="pc-backup">
          <source media="(max-width:720px) and (orientation:portrait)" srcSet={"/care/stage-small"+selected+".webp"}/>
          <img src={"/care/stage"+selected+".webp"} alt="Hepta-Mac, Lycron and Macron Oil on a circular display" draggable={false} fetchPriority="low"/>
        </picture>
        <canvas ref={quick} className="pc-quick" aria-hidden="true"/>
        <canvas ref={art} className="pc-main" role="img" aria-label="Hepta-Mac, Lycron and Macron Oil" />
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
