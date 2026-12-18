import {content} from "@/lib/content";
export const dynamic="force-dynamic";
export async function GET(){
  const {version}=await content();
  return Response.json({version},{headers:{
    "Cache-Control":"no-store",
    "Vercel-CDN-Cache-Control":"max-age=5",
    "X-Robots-Tag":"noindex, nofollow"
  }});
}
