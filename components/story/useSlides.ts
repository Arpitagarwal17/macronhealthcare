"use client";
import {useCallback,useEffect,useRef,useState} from "react";

// A timed advance only runs while the carousel is in view and the user is not interacting.
export function useSlides(count:number,duration:number) {
  const root=useRef<HTMLElement>(null);
  const [slide,setSlide]=useState({index:0,dir:1});
  const [auto,setAuto]=useState(false);
  const [visible,setVisible]=useState(false);
  const [front,setFront]=useState(true);
  const [reduced,setReduced]=useState(false);
  const [hold,setHold]=useState(false);
  const [cycle,restart]=useState(0);
  const selected=useRef(false);
  const select=useCallback((idx:number,dir?:number)=>{
    setSlide(s=>({index:(idx+count)%count,dir:dir??(idx>s.index?1:-1)}));
    setHold(false);restart(prev=>prev+1);
  },[count]);
  const step=useCallback((dir:number)=>{
    setSlide(s=>({index:(s.index+dir+count)%count,dir}));
    setHold(false);restart(prev=>prev+1);
  },[count]);
  const toggle=()=>{selected.current=true;setAuto(v=>!v);setHold(false)};
  const pause=()=>{selected.current=true;setAuto(false)};
  useEffect(()=>{
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>{setReduced(motion.matches);if(motion.matches||!selected.current)setAuto(!motion.matches)};
    sync();motion.addEventListener("change",sync);
    const ob=new IntersectionObserver(rows=>setVisible(rows[rows.length-1].intersectionRatio>.18),{threshold:[0,.2]});
    if(root.current)ob.observe(root.current);
    const visibility=()=>setFront(!document.hidden);visibility();
    document.addEventListener("visibilitychange",visibility);
    return ()=>{motion.removeEventListener("change",sync);ob.disconnect();document.removeEventListener("visibilitychange",visibility)};
  },[]);
  const running=auto && visible && front && !hold;
  useEffect(()=>{
    if(!running)return;
    const timer=setTimeout(()=>step(1),duration);
    return ()=>clearTimeout(timer);
  },[running,cycle,step,duration]);
  const keys=(e:React.KeyboardEvent)=>{
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();step(e.key==="ArrowLeft"?-1:1)}
    if(e.key==="Home"||e.key==="End"){e.preventDefault();select(e.key==="Home"?0:count-1)}
  };
  return {root,active:slide.index,direction:slide.dir,running,auto,reduced,hold,setHold,visible:visible&&front,select,step,toggle,pause,keys,cycle};
}

export function useSwipe(step:(dir:number)=>void){
  const origin=useRef<{x:number;y:number;id:number}|null>(null);
  const suppress=useRef(false);
  return {
    onPointerDown(e:React.PointerEvent){
      suppress.current=false;
      if(e.button!==0||!e.isPrimary)return;
      origin.current={x:e.clientX,y:e.clientY,id:e.pointerId};
    },
    onPointerCancel(){origin.current=null},
    onPointerUp(e:React.PointerEvent){
      const start=origin.current;origin.current=null;
      if(!start||start.id!==e.pointerId)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(Math.abs(dx)>37&&Math.abs(dx)>Math.abs(dy)*1.3){
        suppress.current=true;step(dx<0?1:-1);setTimeout(()=>{suppress.current=false},320);
      }
    },
    onClickCapture(e:React.MouseEvent){if(suppress.current){e.preventDefault();e.stopPropagation();suppress.current=false}}
  }
}