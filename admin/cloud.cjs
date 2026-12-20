
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {get,put,del,BlobPreconditionFailedError}=require('@vercel/blob');
const {createStore}=require('./store.cjs');
const {createAuth,MAX_AGE}=require('./auth.cjs');
const {authorize,canUpload,check,isOwner}=require('./permissions.cjs');
const config={access:'private',addRandomSuffix:false};
const privateRead={access:'private',useCache:false};
const root='macron/v1/';
const accountKey=root+'accounts.json',siteKey=root+'website.json';
const jsonOptions={...config,contentType:'application/json'};
const MAX_PART=3*1024*1024;
const MB=1024*1024;
const mediaPattern=/^\/media\/([a-f0-9]{32})\/([a-z0-9-]{1,110})\.(jpg|webp|png|pdf)$/;
const escapeConflict=()=>check(false,'Another change was saved first. Reload and try again.',409);
async function load(key){
  const record=await get(key,privateRead).catch(()=>{
    // Account and edit requests must never use the public fallback catalogue.
    check(false,'Admin storage is temporarily unavailable. Please try again later.',503);
  });
  check(record?.stream&&record.blob.etag,'Storage unavailable. Please try again.',503);
  const value=await new Response(record.stream).json();
  // A compressed GET prefixes the original object tag with W/. Blob's write API matches the stored object's tag.
  return {data:value,etag:record.blob.etag.replace(/^W\//,'')};
}
async function compareAndSet(key,etag,body){
  check(etag,'The record needs to be reloaded.',409);
  try{
    await put(key,body,{...jsonOptions,allowOverwrite:true,ifMatch:etag});
  }catch(e){if(e instanceof BlobPreconditionFailedError)escapeConflict();throw e}
}
async function accounts(){
  const {data,etag}=await load(accountKey),original=JSON.stringify(data);
  const auth=createAuth(os.tmpdir(),data);
  async function persist(){
    const serialized=JSON.stringify(auth.serialize());
    if(serialized!==original)await compareAndSet(accountKey,etag,serialized);
  }
  return {auth,persist};
}
function website(doc,extra={}){
  return createStore({cloud:true,website:doc.website,history:doc.history,media:new Map(),...extra});
}
async function snapshot(auth,u,doc){
  if(u.forceChange)return auth.snapshot({},u);
  const state=doc||(await load(siteKey)).data;
  const store=website(state);
  return auth.snapshot(store.view(store.get()),u);
}
async function assetMetadata(input){
  const sources=[...new Set(Object.values(input.value||{}).filter(x=>typeof x==='string'&&mediaPattern.test(x)))];
  check(sources.length<=32,'Too many files.',400);
  const media=new Map();
  await Promise.all(sources.map(async src=>{
    const [,digest,slug,ext]=src.match(mediaPattern);
    const {data}=await load(root+'files/'+digest+'/meta.json');
    check(data.slug===slug&&data.ext===ext,'Invalid uploaded file.',400);
    media.set(src,data);
  }));
  return media;
}
async function save(auth,user,token,input){
  const {data:doc,etag}=await load(siteKey);
  authorize(user,input,doc.website);
  let restore;
  if(input.op==='revert'){
    const revision=doc.history.find(row=>row.key===input.key);
    check(isOwner(user)&&revision,'Unknown revision.',403);
    restore=(await load(revision.ref)).data;
  }
  const media=await assetMetadata(input);
  let next,ref;
  const store=website(doc,{media,restore,commit(before,after,label){
    const key=String(before.version).padStart(10,'0')+'.json';
    ref=root+'revisions/'+crypto.randomUUID()+'.json';
    next={website:after,history:[{key,ref,label,time:after.updated},...doc.history].slice(0,30)};
  }});
  store.action(input,user.username);
  // Immutable revisions are written first. Only the winning conditional update publishes their reference.
  await put(ref,JSON.stringify(doc.website),jsonOptions);
  const fresh=(await accounts()).auth;
  fresh.userOf(token);
  await compareAndSet(siteKey,etag,JSON.stringify(next));
  const expired=doc.history.slice(29).map(row=>row.ref);
  if(expired.length)await del(expired).catch(()=>{});
  return snapshot(fresh,user,next);
}
async function requestBytes(req,limit){
  check(Number(req.headers.get('content-length')||0)<=limit,'The file is too large.',413);
  const data=Buffer.from(await req.arrayBuffer());
  check(data.length>0&&data.length<=limit,'Check the file size.',413);
  return data;
}
async function storeAsset(bytes,kind,name){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'macron-upload-'));
  try{
    const store=createStore({dir}),file=await store.upload(bytes,name,kind);
    const match=file.src.match(mediaPattern);
    check(match,'Invalid upload.',400);
    const [,digest,slug,ext]=match;
    const here=path.join(dir,'uploads',digest);
    const prefix=root+'files/'+digest+'/';
    const types={jpg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf'};
    // Content-addressed paths can only be replaced by an identical upload of the same kind.
    await Promise.all((ext==='jpg'?['jpg','webp']:[ext]).map(format=>put(prefix+slug+'.'+format,
      fs.readFileSync(path.join(here,'file.'+format)),{...config,allowOverwrite:true,contentType:types[format]})));
    await put(prefix+'meta.json',fs.readFileSync(path.join(here,'meta.json')),{...jsonOptions,allowOverwrite:true});
    return file;
  }finally{
    if(path.dirname(dir)===os.tmpdir()&&path.basename(dir).startsWith('macron-upload-'))fs.rmSync(dir,{recursive:true,force:true});
  }
}
async function upload(req,params,u,token){
  const kind=params.get('kind'),name=params.get('name');
  check(canUpload(u,kind,name),'You cannot upload this file.',403);
  check(/^[a-z0-9-]{1,110}$/.test(name)&&['photo','aid','logo','image','pdf'].includes(kind),'Check the file name.',400);
  const batch=params.get('batch'),limit=(kind==='pdf'?32:20)*MB;
  let bytes=await requestBytes(req,MAX_PART);
  if(!batch)return storeAsset(bytes,kind,name);
  const part=Number(params.get('part')),count=Number(params.get('count'));
  check(/^[a-f0-9-]{36}$/.test(batch)&&Number.isInteger(count)&&count>=2&&count<=Math.ceil(limit/MAX_PART)&&
    Number.isInteger(part)&&part>=0&&part<count,'Check the upload sequence.',400);
  const key=i=>root+'staging/'+u.id+'/'+batch+'/'+kind+'-'+name+'-'+i;
  if(part<count-1){
    check(bytes.length===MAX_PART,'Incomplete upload.',400);
    await put(key(part),bytes,{...config,contentType:'application/octet-stream'});
    return {received:true};
  }
  const keys=Array.from({length:part},(_,i)=>key(i));
  try{
    check(part*MAX_PART+bytes.length<=limit,'Choose a smaller file.',413);
    const segments=await Promise.all(keys.map(async k=>{
      const value=await get(k,privateRead);
      check(value?.stream,'The upload is incomplete. Please retry.',400);
      return Buffer.from(await new Response(value.stream).arrayBuffer());
    }));
    bytes=Buffer.concat([...segments,bytes]);
    (await accounts()).auth.userOf(token);
    return await storeAsset(bytes,kind,name);
  }finally{await del(keys).catch(()=>{})}
}
async function api(req,action){
  const post=req.method==='POST',url=new URL(req.url);
  const secure=process.env.VERCEL_ENV==='production'||url.protocol==='https:';
  const host=req.headers.get('host');
  const cookieName=secure?'__Secure-macron_session':'macron_test_session';
  const token=(req.headers.get('cookie')||'').split(/;\s*/).find(c=>c.startsWith(cookieName+'='))?.split('=')[1]||'';
  const session=value=>`${cookieName}=${value}; HttpOnly; Path=/admin; SameSite=Strict; Max-Age=${value?MAX_AGE:0}${secure?'; Secure':''}`;
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
  const respond=(data,status=200)=>Response.json(data,{status,headers});
  try{
    check(post?['login','logout','password','team','upload','save'].includes(action):req.method==='GET'&&['site','session'].includes(action),'Page not found.',404);
    if(post)check(req.headers.get('origin')===(secure?'https://':'http://')+host&&req.headers.get('x-macron-admin')==='1','Use the sign-in page on this website.',403);
    if(action!=='login')check(/^[a-zA-Z0-9_-]{43}$/.test(token),'Sign in to continue.',401);
    check(process.env.BLOB_READ_WRITE_TOKEN&&(process.env.VERCEL_ENV==='production'||process.env.MACRON_CLOUD==='1'),'Admin access is disabled in previews.',503);
    let input;
    if(post&&action!=='upload'){
      check(req.headers.get('content-type')?.split(';')[0]==='application/json','Invalid request format.',415);
      const bytes=await requestBytes(req,120000);
      try{input=JSON.parse(bytes.toString('utf8'))}catch{check(false,'Invalid request.',400)}
      check(input&&typeof input==='object'&&!Array.isArray(input),'Invalid request.',400);
    }
    const {auth,persist}=await accounts();
    if(action==='logout'){
      auth.logout(token);await persist();headers['Set-Cookie']=session('');return respond({ok:true});
    }
    if(action==='session'){
      const {id,revision}=auth.userOf(token,true,false);return respond({id,revision});
    }
    let result,user;
    try{
      if(action==='login'){
        const ip=req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')?.split(',')[0]||'local';
        const fingerprint=crypto.createHash('sha256').update(ip).digest('hex');
        result=await auth.login(input,fingerprint,token);user=result.user;
      }else if(action==='password'){
        result=await auth.change(token,input);user=result.user;
      }else if(action==='team')user=await auth.team(token,input);
      else user=auth.userOf(token,action==='site');
    }finally{
      // Persist failed attempt counters as well as successful session changes across workers.
      await persist();
    }
    if(result)headers['Set-Cookie']=session(result.token);
    if(action==='save')return respond(await save(auth,user,token,input));
    if(action==='upload')return respond(await upload(req,url.searchParams,user,token));
    return respond(await snapshot(auth,user));
  }catch(error){
    if(!error.status)console.error('Admin operation failed',action,error.name,error.code);
    return respond({error:error.status?error.message:'Unable to complete this request. Try again.'},error.status||500);
  }
}
module.exports={api};
