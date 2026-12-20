import {get} from "@vercel/blob";
export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(req:Request, {params}:{params:Promise<{digest:string,filename:string}>}){
  const {digest,filename}=await params;
  const match=filename.match(/^[a-z0-9-]{1,110}\.(jpg|webp|png|pdf)$/);
  if(!match||!(/^[a-f0-9]{32}$/).test(digest)||!process.env.BLOB_READ_WRITE_TOKEN)return new Response(null,{status:404});
  const file=await get("macron/v1/files/"+digest+"/"+filename,{
    access:"private",ifNoneMatch:req.headers.get("if-none-match")??undefined,
  }).catch(()=>undefined);
  if(file===undefined)return new Response(null,{status:503,headers:{"Cache-Control":"no-store","Retry-After":"300"}});
  if(!file)return new Response(null,{status:404});
  const mime:Record<string,string>={jpg:"image/jpeg",png:"image/png",pdf:"application/pdf",webp:"image/webp"};
  const headers={
    "Content-Type":mime[match[1]],
    "Content-Disposition":'inline; filename="'+filename+'"',
    "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'none'; sandbox",
    "Cache-Control":"public, max-age=31536000, immutable",
    "Vercel-CDN-Cache-Control":"public, s-maxage=31536000, immutable",
    "ETag":file.blob.etag
  };
  return new Response(file.stream,{status:file.statusCode,headers});
}
