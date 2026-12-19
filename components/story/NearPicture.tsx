"use client";

import {useEffect, useRef, useState, type ReactNode} from "react";

// Some browsers start native lazy loads several screens ahead, even on slow
// networks. Give the first screen priority while reserving the real img's box.
// When scripting isn't available the browser uses the normal sources directly.
const blank = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export default function NearPicture({children}: {children: ReactNode}) {
  const ref = useRef<HTMLPictureElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const img = ref.current?.querySelector("img");
    if (!img || !("IntersectionObserver" in window)) {
      setNear(true);
      return;
    }
    const load = () => {
      observer.disconnect();
      window.removeEventListener("beforeprint", load);
      setNear(true);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) load();
    }, {rootMargin: "520px 0px"});
    observer.observe(img);
    window.addEventListener("beforeprint", load);
    return () => {
      observer.disconnect();
      window.removeEventListener("beforeprint", load);
    };
  }, []);

  return <picture ref={ref} style={{display:"contents"}}>
    {!near && <source media="(scripting: enabled)" srcSet={blank}/>}
    {children}
  </picture>;
}
