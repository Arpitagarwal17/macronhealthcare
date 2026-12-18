"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStorageChoice } from "@/components/StoragePreferences";
import { Title } from "./Headline";
import PhotoStage, { type Featured } from "./PhotoStage";
import Stage from "./Stage";

type Props = {
  heading: string;
  children: ReactNode;
  featured: Featured[];
  models: boolean;
};

export default function FeaturedBrands({heading, children, featured, models}: Props) {
  const section = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduce, setReduce] = useState(false);
  const ready = useStorageChoice() != null;

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => {
      setReduce(motion.matches);
      setPaused(motion.matches);
    };
    updateMotion();
    motion.addEventListener("change", updateMotion);

    let onScreen = false;
    const sync = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting && entry.intersectionRatio > 0;
      sync();
    }, {rootMargin: "-74px 0px 0px", threshold: [0, 0.01]});
    observer.observe(section.current!.querySelector(".pc-plate")!);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", updateMotion);
    };
  }, []);

  const play = ready && !paused;
  return (
    <section id="brands" className="pc-brands" ref={section} aria-labelledby="featured-heading"
      aria-roledescription="carousel"
      onKeyDown={e => {
        if (e.key === " " && e.target instanceof Element && e.target.matches(".pc-plate")) {
          e.preventDefault();
          if (!e.repeat) setPaused(value => !value);
        }
      }}>
      <span id="packs" aria-hidden="true" />
      <h2 id="featured-heading" className="mc-boundary pc-stage-heading"><Title text={heading} /></h2>
      <div className="pc-stage-wrap">
        {models
          ? <Stage active={visible} run={play} reduce={reduce && paused} />
          : <PhotoStage items={featured} playing={play && visible} />}
        <div className="pc-product-nav">{children}</div>
      </div>
    </section>
  );
}
