"use client";

import {useEffect, useRef, useState, type ReactNode} from "react";

// Some browsers start native lazy loads several screens ahead, even on slow
// networks. Give the first screen priority while reserving the real img's box.
// When scripting isn't available the browser uses the normal sources directly.
const blank = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const waiting = new Map<Element, () => void>();
let observer: IntersectionObserver | undefined;
function loadForPrint() {
  for (const load of waiting.values()) load();
}

export default function NearPicture({children}: {children: ReactNode}) {
  const ref = useRef<HTMLPictureElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const img = ref.current?.querySelector("img");
    if (!img || !("IntersectionObserver" in window)) {
      setNear(true);
      return;
    }
    if (!observer) {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) waiting.get(entry.target)?.();
        }
      }, {rootMargin: "520px 0px"});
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
  }, []);

  return <picture ref={ref} style={{display:"contents"}}>
    {!near && <source media="(scripting: enabled)" srcSet={blank}/>}
    {children}
  </picture>;
}
