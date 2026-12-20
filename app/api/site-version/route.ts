import {revalidateTag} from "next/cache";
import {publication} from "@/lib/content";
import {publicationTag} from "@/lib/publication";
import initial from "@/content/defaults.json";
export const dynamic="force-dynamic";
export async function GET(){
  const {website,retryAfter}=await publication();
  // Do not discard a successful publication on an outage. When a failed
  // read is a minute old, let the next visit try storage again.
  if(retryAfter && Date.now()>=retryAfter)revalidateTag(publicationTag);
  const version=website?.version??initial.version;
  return Response.json({version},{headers:{
    "Cache-Control":"no-store",
    "Vercel-CDN-Cache-Control":"public, s-maxage=20",
    "X-Robots-Tag":"noindex, nofollow"
  }});
}
