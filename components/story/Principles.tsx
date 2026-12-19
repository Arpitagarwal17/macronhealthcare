"use client";

import {useEffect, useRef, useState} from "react";
import type {KeyboardEvent, TouchEvent} from "react";
import {Pause, Play} from "lucide-react";

import {useWebsite} from "../WebsiteSettings";
import NearPicture from "./NearPicture";
import {homeSrcSet} from "@/lib/homeImages";
import {headingText} from "./Headline";
import type {Site} from "@/lib/content";
export default function Principles({config:c}:{config:Site["principles"]}) {
  const {visibility:v}=useWebsite();
  const duration=c.seconds*1000;
  const stories=(["mission","vision","values"] as const).filter(key=>v[key]).map(key=>({
    key,copy:c[key],image:c[`${key}Image`],alt:c[`${key}Alt`],
    variants:key==="mission"&&c.missionImage==="/stories/family-terrace-1536.webp"?"/stories/family-terrace-768.webp 768w, /stories/family-terrace-1536.webp 1536w":homeSrcSet(c[`${key}Image`]),
  }));
  const root = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(0);
  const [expanded, setExpanded] = useState(true);
  const [automatic, setAutomatic] = useState(false);
  const [visible, setVisible] = useState(false);
  const start = useRef<{x:number; y:number} | null>(null);

  useEffect(() => {
    const el = root.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const followLink = () => {
      const index = stories.findIndex(s => location.hash === "#" + s.key);
      if (index < 0) return;
      setCurrent(index);
      setExpanded(true);
      setAutomatic(false);
    };
    const preference = () => setAutomatic(!motion.matches);
    preference();
    followLink();
    window.addEventListener("hashchange", followLink);
    motion.addEventListener("change", preference);

    let onScreen = false;
    const update = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting && entry.intersectionRatio >= .38;
      update();
    }, {threshold:[0, .38], rootMargin:"-72px 0px 0px 0px"});
    observer.observe(el.querySelector(".pc-guide-list")!);
    document.addEventListener("visibilitychange", update);

    // Reserve the tallest paragraph so automatic changes never move the next section.
    const paragraphs = Array.from(el.querySelectorAll<HTMLElement>(".pc-guide-copy p"));
    const measure = () => {
      const height = Math.ceil(Math.max(...paragraphs.map(p => p.getBoundingClientRect().height)));
      el.style.setProperty("--guide-height", height + "px");
    };
    const observerSize = new ResizeObserver(measure);
    paragraphs.forEach(p => observerSize.observe(p));
    measure();
    return () => {
      window.removeEventListener("hashchange", followLink);
      document.removeEventListener("visibilitychange", update);
      motion.removeEventListener("change", preference);
      observer.disconnect();
      observerSize.disconnect();
    };
  }, []);

  const playing = automatic && visible && expanded;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setCurrent((current + 1) % stories.length), duration);
    return () => window.clearTimeout(timer);
  }, [current, playing]);

  function choose(index:number, toggle=false) {
    setAutomatic(false);
    setExpanded(!toggle || !expanded || current !== index);
    setCurrent(index);
  }
  function onKey(event:KeyboardEvent<HTMLButtonElement>, index:number) {
    const keys:Record<string,number> = {
      ArrowDown:(index+1)%stories.length, ArrowRight:(index+1)%stories.length,
      ArrowUp:(index+stories.length-1)%stories.length, ArrowLeft:(index+stories.length-1)%stories.length,
      Home:0, End:stories.length-1
    };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = keys[event.key];
    choose(next);
    root.current?.querySelectorAll<HTMLButtonElement>(".pc-guide-title")[next]?.focus({preventScroll:true});
  }
  function swipe(e:TouchEvent) {
    const point = start.current;
    start.current = null;
    if (!point || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - point.x;
    const dy = e.changedTouches[0].clientY - point.y;
    if (Math.abs(dx) > Math.max(42, Math.abs(dy)*1.5)) {
      choose((current + (dx > 0 ? -1 : 1) + stories.length) % stories.length);
    }
  }

  return (
    <section ref={root} id="quality" className="pc-guides" aria-labelledby="guide-heading" data-playing={playing}>
      {stories.map(s => <span key={s.key} id={s.key} className="pc-guide-anchor" aria-hidden />)}
      <div className="mc-boundary pc-guide-layout">
        <div className="pc-guide-photos"
          onTouchStart={e => {
            const t = e.touches[0];
            start.current = e.touches.length === 1 ? {x:t.clientX, y:t.clientY} : null;
          }}
          onTouchCancel={() => {start.current = null}}
          onTouchEnd={swipe}>
          {stories.map((s,i) =>
            <NearPicture key={s.key}><img className={"pc-guide-img pc-guide-"+s.key}
              src={s.image} srcSet={s.variants} sizes="(max-width: 840px) 92vw, (max-width: 1500px) 44vw, 670px"
              loading="lazy" decoding="async" draggable={false} alt={s.alt} aria-hidden={current!==i} /></NearPicture>
          )}
          <button type="button" hidden={stories.length<2} className="pc-guide-play" aria-label={automatic ? "Pause stories" : "Play stories"}
            onClick={() => {setExpanded(true); setAutomatic(!automatic)}}>
            {automatic ? <Pause aria-hidden size={15} fill="currentColor"/> : <Play aria-hidden size={15} fill="currentColor"/>}
          </button>
        </div>
        <div className="pc-guide-list">
          <h2 className="pc-kicker" id="guide-heading" data-rise>{headingText(c.title)}</h2>
          {stories.map((s,i) => {
            const open = i===current && expanded;
            return (
              <article key={s.key} className="pc-guide-item" data-open={open} data-rise>
                <h3>
                  <button type="button" className="pc-guide-title" id={s.key+"-title"}
                    aria-expanded={open} aria-controls={s.key+"-copy"}
                    onClick={() => choose(i,true)} onKeyDown={e => onKey(e,i)}
                    onFocus={e => {if(e.currentTarget.matches(":focus-visible")) setAutomatic(false)}}>
                    <span>Our <em>{s.key}</em></span>
                    <span className="pc-guide-switch" aria-hidden />
                  </button>
                </h3>
                <div className="pc-guide-copy" id={s.key+"-copy"} role="region" aria-labelledby={s.key+"-title"} aria-hidden={!open}>
                  <div><div><p className="pc-body">{s.copy}</p></div></div>
                </div>
                <span className="pc-guide-rule" aria-hidden>
                  <i style={{animationDuration:duration+"ms"}}/>
                </span>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
