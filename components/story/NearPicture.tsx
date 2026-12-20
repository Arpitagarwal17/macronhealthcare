"use client";

import {useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from "react";

// Some browsers start native lazy loads several screens ahead, even on slow
// networks. Give the first screen priority while reserving the real img's box.
// When scripting isn't available the browser uses the normal sources directly.
const blank = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const waiting = new Map<Element, () => void>();
let observer: IntersectionObserver | undefined;
function loadForPrint() {
  for (const load of waiting.values()) load();
}

function useNear(ref: RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const img = ref.current?.querySelector("img") ?? ref.current;
    if (!img || !("IntersectionObserver" in window)) {
      setNear(true);
      return;
    }
    if (!observer) {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) waiting.get(entry.target)?.();
        }
      }, {rootMargin: "300px 0px"});
      window.addEventListener("beforeprint", loadForPrint);
    }
    const remove = () => {
      if (!waiting.delete(img)) return;
      observer?.unobserve(img);
      if (!waiting.size) {
        observer?.disconnect();
        observer = undefined;
        window.removeEventListener("beforeprint", loadForPrint);
      }
    };
    waiting.set(img, () => {remove(); setNear(true);});
    observer.observe(img);
    return remove;
  }, [ref]);
  return near;
}

// Related cards already have visible brand and form labels. Keep their
// decorative previews separate from the current page's main image.
export function RelatedPreview({src, className}: {src:string; className:string}) {
  const ref = useRef<HTMLSpanElement>(null);
  const near = useNear(ref);
  const small = src.startsWith("/catalog/") ? src.replace(/\.webp$/, "-480.webp") : src;
  const style = { "--pack": `url("${src}")`, "--pack-small": `url("${small}")` } as CSSProperties;
  return <span aria-hidden="true" className={className} ref={ref} style={style} data-pending={!near}/>;
}

export default function NearPicture({children}: {children: ReactNode}) {
  const ref = useRef<HTMLPictureElement>(null);
  const near = useNear(ref);

  return <picture ref={ref} style={{display:"contents"}}>
    {!near && <source media="(scripting: enabled)" srcSet={blank}/>}
    {children}
  </picture>;
}
