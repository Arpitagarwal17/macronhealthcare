const db = require("../../../../admin/database.cjs");
export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(req:Request, {params}:{params:Promise<{digest:string,filename:string}>}){
  const {digest,filename}=await params;
  const match=filename.match(/^[a-z0-9-]{1,110}\.(jpg|webp|png|pdf)$/);
  if(!match||!(/^[a-f0-9]{32}$/).test(digest)||!process.env.DATABASE_URL||
    (process.env.VERCEL_ENV!=="production"&&process.env.MACRON_CLOUD!=="1"))return new Response(null,{status:404});
  const etag='"'+digest+'-'+filename+'"';
  const mime:Record<string,string>={jpg:"image/jpeg",png:"image/png",pdf:"application/pdf",webp:"image/webp"};
  const headers={
    "Content-Type":mime[match[1]],
    "Content-Disposition":'inline; filename="'+filename+'"',
    "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'none'; sandbox",
    "Cache-Control":"public, max-age=31536000, immutable",
    "Vercel-CDN-Cache-Control":"public, s-maxage=31536000, immutable",
    "ETag":etag
  };
  if(req.headers.get("if-none-match")===etag)return new Response(null,{status:304,headers});
  const stream=await db.fileStream("macron/v1/files/"+digest+"/"+filename).catch(()=>undefined);
  if(stream===undefined)return new Response(null,{status:503,headers:{"Cache-Control":"no-store","Retry-After":"60"}});
  if(!stream)return new Response(null,{status:404});
  return new Response(stream,{headers});
}
