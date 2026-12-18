/**
 * Validate actual exported files and fragments, optionally exercising the loopback server.
 * No outgoing calls to external websites, chat, maps, phone or email.
 * npm run check:links -- --local http://127.0.0.1:41780 --report ../care-studio/links-14.json
 * npm run check:links -- --release
 */
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import { join, posix, resolve } from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";

const {values:{local,report,release}}=parseArgs({options:{
  local:{type:"string"},report:{type:"string"},release:{type:"boolean"},
}});
if(local && !/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(local)) throw Error("Provide the loopback preview origin only.");
const root=resolve(release?"release":"out");
const site=new URL(process.env.NEXT_PUBLIC_SITE_URL||"https://www.macronhealthcare.com").origin;
const data=file=>readFile(join(root,file),"utf8");
const decode=value=>value.replace(/&amp;/g,"&").replace(/&#x27;/g,"'").replace(/&quot;/g,'"');
const props=t=>Object.fromEntries(Array.from(t.matchAll(/\s([\w-]+)="([^"]*)"/g),m=>[m[1].toLowerCase(),decode(m[2])]));
const problems=[], urls=new Map(), jumps=[], ids=new Map(), redirects=new Map(), external=new Set(), pages=new Set();
const log=(source,msg)=>problems.push(source+" — "+msg);
let internalReferences=0, downloads=0, anchorCount=0, statusChecks=0, jpegCount=0, pdfCount=0;

for(const line of (await data("_redirects")).split(/\r?\n/)){
  if(!line||line.startsWith("#"))continue;
  const [a,b,code]=line.split(/\s+/);
  if(code!=="301"||redirects.has(a)||!/^\/[^/]/.test(b))log(a,"Invalid redirect rule");
  redirects.set(a,b);
}
function link(source,raw,kind="asset"){
  if(raw===undefined||/^(data:|blob:)/.test(raw))return;
  if(!raw || raw==="#")return log(source,"Empty link");
  let u;try{u=new URL(raw,site+source)}catch{return log(source,"Malformed URL "+raw)}
  if(u.origin!==site){
    external.add(u.href);
    const safe=u.href==="mailto:rb.macron@gmail.com"||u.href==="tel:+919414073960"||
      (u.origin==="https://wa.me" && u.pathname==="/919414073960" && !!u.searchParams.get("text"))||
      (u.origin==="https://www.google.com" && u.pathname==="/maps/search/" && u.searchParams.get("api")==="1" && !!u.searchParams.get("query"));
    if(!safe)log(source,"Check external destination "+u.href);
    return;
  }
  internalReferences++;
  if(kind==="a") anchorCount++;
  const path=u.pathname+u.search;
  if(redirects.has(u.pathname))log(source,"New link still uses legacy URL "+raw);
  if(!urls.has(path))urls.set(path,source);
  if(u.hash)jumps.push([source,u.pathname,decodeURIComponent(u.hash.slice(1))]);
}
const paths=(await readdir(root,{recursive:true})).map(file=>file.replaceAll("\\","/"));
for(const file of paths.filter(name=>name.endsWith(".html"))){
  const page=file==="index.html"?"/":"/"+file.slice(0,-5);
  const html=await data(file);
  const markup=html.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,(all,t)=>t.toLowerCase()==="script"?all.split(">")[0]+">":" ");
  if(!redirects.has(page))link(page,page==="/error"?"/error.html":page);
  pages.add(page);
  const publicRoute = !redirects.has(page) && !["/404","/error","/basket","/seo-review"].includes(page) && !page.startsWith("/packs/");
  const metadata = Array.from(markup.matchAll(/<meta\b[^>]*>/gi),m=>props(m[0]));
  const canonical = Array.from(markup.matchAll(/<link\b[^>]*>/gi),m=>props(m[0])).filter(x=>x.rel==="canonical");
  const blocksIndexing = metadata.some(m=>m.name==="robots" && /noindex/i.test(m.content));
  if((release && publicRoute)===blocksIndexing)log(page,"Unexpected indexability of HTML file");
  if(publicRoute){
    const destination = page.replace(/^\/doctor-presentation\//,"/product-portfolio/");
    if(canonical.length!==1||new URL(canonical[0].href).href!==new URL(destination,site).href)log(page,"Invalid canonical link");
    if((markup.match(/<h1\b/gi)||[]).length!==1)log(page,"Page should have one main heading");
    for(const name of ["description","og:title","og:description","og:image","twitter:image"])if(!metadata.some(m=>(m.name||m.property)===name&&m.content))log(page,"Missing "+name);
  }
  const allIds=Array.from(markup.matchAll(/\sid="([^"]+)"/g),m=>m[1]);
  ids.set(page,new Set(allIds));
  if(page==="/error")ids.set("/error.html",new Set(allIds));
  if(allIds.some((val,i)=>allIds.indexOf(val)!==i&&!val.startsWith(":")))log(page,"Duplicate id");
  for(const tag of markup.matchAll(/<(a|form|img|script|link|source|meta|video|iframe)\b[^>]*>/gi)){
    const t=tag[1].toLowerCase(),a=props(tag[0]);
    if(t==="a"&&a.download){
      downloads++;
      if(/\.jpg$/i.test(a.href)&&!a.href.endsWith("/"+a.download))log(page,"Unexpected download name "+a.download);
    }
    if(t==="meta"&&["og:image","twitter:image","og:url"].includes(a.name||a.property))link(page,a.content);
    if(t==="img"&&!Object.hasOwn(a,"alt"))log(page,"Missing alt on "+a.src);
    if(t==="a"&&!a.href)log(page,"Anchor without target");
    for(const key of ["src","href","poster","action"])link(page,a[key],t);
    for(const key of ["imagesrcset","srcset"])if(a[key])for(const entry of a[key].split(","))link(page,entry.trim().split(/\s+/)[0]);
  }
  for(const json of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)){
    JSON.parse(json[1],(key,v)=>{if(typeof v==="string"&&v.startsWith(site)&&key!=="@id")link(page,v);return v});
  }
}
for(const f of paths.filter(f=>f.endsWith(".css"))){
  for(const [,img] of (await data(f)).matchAll(/url\(["']?([^"')]+)["']?\)/g))link("/"+f,img);
}
for (const img of JSON.parse(await data("site.webmanifest")).icons)link("/site.webmanifest",img.src);
for(const [,raw] of (await data("sitemap.xml")).matchAll(/<(?:image:)?loc>(.*?)<\/(?:image:)?loc>/g))link("/sitemap.xml",decode(raw));
for(const key of ["/sitemap.xml","/robots.txt","/sw.js"])link("/",key);
for(const [from,to] of redirects)link(from,to);
for(const [source,route,fragment] of jumps)if(!ids.get(route)?.has(fragment))log(source,"Missing fragment "+route+"#"+fragment);
async function pool(items,fn){
  let p=0;
  await Promise.all(Array.from({length:5},async()=>{while(p<items.length){const x=items[p++];try{await fn(...x)}catch(e){log(x[0],e.message)}}}));
}
const fetchLocal=path=>fetch(local+path,{redirect:"manual",signal:AbortSignal.timeout(15000)});
const extensions={".jpg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".pdf":"application/pdf",".png":"image/png",".css":"text/css",".js":"text/javascript",".woff2":"font/woff2",".xml":"application/xml"};
const seenFiles=new Set();
await pool([...urls],async(path,source)=>{
  const route=decodeURIComponent(path.split("?")[0]);
  const file=route==="/"?"/index.html":pages.has(route)?route+".html":route;
  const info=await stat(join(root,file)).catch(()=>null);
  if(!info?.isFile()||!info.size)return log(source,"Missing file "+path);
  const extension=posix.extname(file);
  if(!seenFiles.has(file)){
    seenFiles.add(file);
    if([".jpg",".webp",".png"].includes(extension)){
      const meta=await sharp(join(root,file)).metadata();
      if(!meta.width||!meta.height)log(source,"Invalid image "+path);
      if(extension===".jpg")jpegCount++;
    }
    if(extension===".pdf"){
      pdfCount++;const pdf=await readFile(join(root,file));
      if(!pdf.subarray(0,5).equals(Buffer.from("%PDF-"))||!pdf.subarray(-200).includes("%%EOF"))log(source,"Invalid PDF "+path);
    }
  }
  if(!local)return;
  const r=await fetchLocal(path);
  statusChecks++;
  if(r.status!==200)log(source,"HTTP "+r.status+" for "+path);
  const type=extensions[extension]||(extension===".html"?"text/html":null);
  if(type&&!r.headers.get("content-type")?.startsWith(type))log(source,"Unexpected MIME type "+path);
  if(!r.headers.get("x-robots-tag")?.includes("noindex"))log(source,"Local robots header missing");
  if((await r.arrayBuffer()).byteLength!==info.size)log(source,"Truncated response "+path);
});
if(local)await pool([...redirects],async(from,to)=>{
  const res=await fetchLocal(from);
  statusChecks++;
  if(res.status!==301||res.headers.get("location")!==to)log(from,"Expected 301 to "+to);
  await res.arrayBuffer();
});
const result={pages:pages.size,htmlAnchorReferences:anchorCount,internalReferences,uniqueTargets:urls.size,distinctFiles:seenFiles.size,
  fragments:jumps.length,redirects:redirects.size,jpegCount,pdfCount,externalFormats:external.size,
  httpResponses:statusChecks,failures:problems.length};
console.log(result);
if(report)await writeFile(report,JSON.stringify({...result,problems,targets:[...urls.keys()].sort()},null,2));
if(problems.length){console.log([...new Set(problems)].slice(0,15));process.exitCode=1}