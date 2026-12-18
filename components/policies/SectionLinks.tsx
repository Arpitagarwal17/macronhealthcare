"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import styles from "./policies.module.css";

export default function SectionLinks({sections}:{sections:{id:string;title:string}[]}) {
  const [active, setActive] = useState(sections[0].id);
  const mobile = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const headings = sections.map(({id})=>document.getElementById(id)!);
    const header = document.querySelector(".mc-header");
    let frame=0;
    const update=()=>{
      frame=0;
      const top = (header?.getBoundingClientRect().bottom ?? 0) + 54;
      const visible = headings.filter(heading=>heading.getBoundingClientRect().top <= top);
      const end = document.documentElement.scrollHeight - window.scrollY <= window.innerHeight + 2;
      setActive(end ? sections[sections.length-1].id : visible.at(-1)?.id ?? sections[0].id);
    };
    const queue=()=>{if(!frame) frame = requestAnimationFrame(update)};
    update();
    window.addEventListener("scroll",queue,{passive:true});
    window.addEventListener("resize",queue);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll",queue);
      window.removeEventListener("resize",queue);
    };
  },[sections]);

  const list=<ul>
    {sections.map(({id,title})=>
      <li key={id}>
        <a href={"#"+id} aria-current={active===id ? "location":undefined} onClick={()=>{
          if(mobile.current) mobile.current.open=false;
          document.getElementById(id)?.focus({preventScroll:true});
        }}>{title}</a>
      </li>
    )}
  </ul>;
  return (
    <nav aria-label="On this page" className={styles.contents}>
      <div><p>On this page</p>{list}</div>
      <details ref={mobile}>
        <summary>On this page <ChevronDown size={19} aria-hidden /></summary>
        {list}
      </details>
    </nav>
  );
}