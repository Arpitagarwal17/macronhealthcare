import {readFileSync} from "node:fs";
import {join} from "node:path";
import {revalidateTag} from "next/cache";
import {publicationTag} from "@/lib/publication";
const { api } = require("../../../admin/cloud.cjs");

export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;

const files = new Map([
  ["", ["index.html","text/html"]],
  ["app.js", ["app.js","application/javascript"]],
  ["presence.js", ["presence.js","application/javascript"]],
  ["admin.css", ["admin.css","text/css"]],
  ["icons.svg", ["icons.svg","image/svg+xml"]]
]);

type Parameters={ params:Promise<{resource?:string[]}> };

async function handle(request:Request,ctx:Parameters){
  const {resource=[]}=await ctx.params;
  if(resource.length===2&&resource[0]==="api"){
    const response:Response=await api(request,resource[1]);
    if(response.ok && resource[1]==="save" && request.method==="POST"){
      revalidateTag(publicationTag);
    }
    return response;
  }
  const headers={
    "Cache-Control":"private, no-store, max-age=0",
    "X-Robots-Tag":"noindex, nofollow, noarchive, nosnippet",
    "Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' blob: data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
    "X-Frame-Options":"DENY",
    "X-Content-Type-Options":"nosniff",
    "Cross-Origin-Resource-Policy":"same-origin",
    "Referrer-Policy":"no-referrer"
  };
  const asset=files.get(resource.join("/"));
  if(!asset||request.method==="POST")return new Response("Not found",{status:404,headers});
  const [filename,mime]=asset;
  const text=readFileSync(join(process.cwd(),"admin",filename),"utf8");
  return new Response(filename==="index.html"?text.replace("<html ", "<html data-cloud "):text,{
    headers:{...headers,"Content-Type":mime+"; charset=utf-8"}
  });
}

export {handle as GET,handle as POST};
