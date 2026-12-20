'use strict';

// Server only. The caller never supplies the database, schema or namespace.
const {neon}=require('@neondatabase/serverless');
const scope=process.env.VERCEL_ENV!=='production' && process.env.MACRON_DB_CHECK==='1' ? 'verification' : 'live';
const siteKey='macron/v1/website.json';
const accountKey='macron/v1/accounts.json';
const MB=1024*1024;
let client;
async function query(sql,args=[],timeout=12000){
  if(!process.env.DATABASE_URL)throw new Error('Database is not configured');
  client??=neon(process.env.DATABASE_URL);
  return client.query(sql,args,{fetchOptions:{cache:'no-store',signal:AbortSignal.timeout(timeout)}});
}

async function read(key,timeout){
  const [row]=await query('SELECT data,rev FROM macron.documents WHERE scope=$1 AND path=$2',[scope,key],timeout);
  return row && {data:row.data,etag:row.rev};
}

// A site edit and its previous snapshot commit together. Concurrent editors
// can never replace an intervening save. Keep older revisions for recovery.
async function replace(key,etag,body,backup){
  const args=[scope,key,etag,body];
  const update='UPDATE macron.documents SET data=$4::jsonb,rev=rev+1,updated_at=now() WHERE scope=$1 AND path=$2 AND rev=$3 RETURNING rev';
  if(!backup)return (await query(update,args)).length===1;
  const rows=await query('WITH changed AS ('+update+') INSERT INTO macron.documents(scope,path,data) SELECT $1,$5,$6::jsonb FROM changed RETURNING rev',
    [...args,backup.key,JSON.stringify(backup.data)]);
  return rows.length===1;
}

// Store immutable published files in chunks. Each SQL call stays well below
// the HTTP driver limit, including for large multipart PDF uploads.
async function writeBytes(key,bytes){
  const n=Math.ceil(bytes.length/(2*MB));
  for(let seq=0;seq<n;seq++){
    const part=bytes.subarray(seq*2*MB,(seq+1)*2*MB);
    await query("INSERT INTO macron.files(scope,path,seq,parts,body) VALUES($1,$2,$3,$4,decode($5,'base64')) ON CONFLICT DO NOTHING",
      [scope,key,seq,n,part.toString('base64')]);
  }
}
async function chunk(key,seq){
  const [part]=await query("SELECT parts,encode(body,'base64') AS payload FROM macron.files WHERE scope=$1 AND path=$2 AND seq=$3",
    [scope,key,seq]);
  return part && {bytes:Buffer.from(part.payload,'base64'),parts:part.parts};
}
async function fileStream(key){
  const first=await chunk(key,0);
  if(!first)return null;
  let seq=0;
  return new ReadableStream({
    async pull(controller){
      const part=seq===0?first:await chunk(key,seq);
      if(!part||part.parts!==first.parts)throw new Error('File unavailable');
      controller.enqueue(part.bytes);
      if(++seq===first.parts)controller.close();
    }
  });
}
async function writeMetadata(key,meta){
  await query('INSERT INTO macron.documents(scope,path,data) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING',[scope,key,meta]);
}

async function stage(key,bytes){
  await query("DELETE FROM macron.staging WHERE scope=$1 AND created_at<now()-interval '1 day'",[scope]);
  await query("INSERT INTO macron.staging(scope,path,body) VALUES($1,$2,decode($3,'base64')) ON CONFLICT(scope,path) DO UPDATE SET body=excluded.body,created_at=now()",
    [scope,key,bytes.toString('base64')]);
}
async function staged(key){
  const [row]=await query("SELECT encode(body,'base64') AS payload FROM macron.staging WHERE scope=$1 AND path=$2",[scope,key]);
  return row && Buffer.from(row.payload,'base64');
}
async function clearStage(paths){
  await query('DELETE FROM macron.staging WHERE scope=$1 AND path=ANY($2::text[])',[scope,paths]);
}
module.exports={scope,query,read,replace,siteKey,accountKey,writeBytes,fileStream,writeMetadata,stage,staged,clearStage};
