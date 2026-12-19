// Apply house style only to displayed headings, including older saved copy.
// Decimal points inside numbers and punctuation in body text stay intact.
export function headingText(text: string) {
  return text.replace(/\.+(?=\s|$)/g, "");
}

export function Title({text,end=1}:{text:string;end?:number}) {
  const words=headingText(text).trim().split(/\s+/);
  const split=Math.max(0,words.length-end);
  return <>{words.slice(0,split).join(" ")}{split>0?" ":""}<em>{words.slice(split).join(" ")}</em></>;
}
export default function Headline({text}:{text:string}) {
  const parts=text.split("\n").map(s=>s.trim()).filter(Boolean);
  return <>{parts.map((p,i)=><span key={i}>{i?" ":""}{i===parts.length-1?<Title text={p}/>:headingText(p)}</span>)}</>;
}
