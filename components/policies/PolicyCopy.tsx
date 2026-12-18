import Link from "next/link";
import {Email} from "./PolicyPage";
export default function PolicyCopy({text}:{text:string}) {
  return <>{text.split(/(\{email\}|\{cookie policy\})/g).map((v,i)=>v==="{email}"?<Email key={i}/>:v==="{cookie policy}"?<Link key={i} href="/cookie-policy#preferences">Cookie Policy</Link>:v)}</>;
}