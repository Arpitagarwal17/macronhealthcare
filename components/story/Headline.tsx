export function Title({text,end=1}:{text:string;end?:number}) {
  const words=text.trim().split(/\s+/);
  const split=Math.max(0,words.length-end);
  return <>{words.slice(0,split).join(" ")}{split>0?" ":""}<em>{words.slice(split).join(" ")}</em></>;
}
export default function Headline({text}:{text:string}) {
  const parts=text.split("\n").map(s=>s.trim()).filter(Boolean);
  return <>{parts.map((p,i)=><span key={i}>{i?" ":""}{i===parts.length-1?<Title text={p}/>:p}</span>)}</>;
}
