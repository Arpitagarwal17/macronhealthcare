
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const db=require('./database.cjs');
const {createStore}=require('./store.cjs');
const {createAuth,MAX_AGE}=require('./auth.cjs');
const {authorize,canUpload,check,isOwner}=require('./permissions.cjs');
const root='macron/v1/';
const {accountKey,siteKey}=db;
const MAX_PART=3*1024*1024;
const MB=1024*1024;
const mediaPattern=/^\/media\/([a-f0-9]{32})\/([a-z0-9-]{1,110})\.(jpg|webp|png|pdf)$/;
const escapeConflict=()=>check(false,'Another change was saved first. Reload and try again.',409);
async function load(key){
  const record=await db.read(key).catch(()=>{
    // Never substitute the public fallback for authenticated accounts or edits.
    check(false,'Admin storage is temporarily unavailable. Please try again later.',503);
  });
  check(record?.etag&&record.data,'Storage unavailable. Please try again.',503);
  return record;
}
async function compareAndSet(key,etag,body,backup){
  check(etag,'The record needs to be reloaded.',409);
  if(!await db.replace(key,etag,body,backup))escapeConflict();
}
async function accounts({activating=false,signingIn=false}={}){
  const {data,etag}=await load(accountKey);
  if(signingIn&&!data.accounts){
    check(data.setup?.expires>Date.now(),'The private setup link has expired. Request a new activation link.',403);
    check(false,'Complete account setup first. Open your private activation file on your computer and choose “Set up my account”.',403);
  }
  check(activating||data.accounts,'Sign in to continue.',401);
  const auth=createAuth(os.tmpdir(),data);
  const original=JSON.stringify(auth.serialize());
  async function persist(){
    check(data.accounts,'Activate the owner account first.',403);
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
  const fresh=(await accounts()).auth;
  fresh.userOf(token);
  await compareAndSet(siteKey,etag,JSON.stringify(next),{key:ref,data:doc.website});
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
    await Promise.all((ext==='jpg'?['jpg','webp']:[ext]).map(format=>db.writeBytes(prefix+slug+'.'+format,
      fs.readFileSync(path.join(here,'file.'+format)))));
    await db.writeMetadata(prefix+'meta.json',fs.readFileSync(path.join(here,'meta.json'),'utf8'));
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
    await db.stage(key(part),bytes);
    return {received:true};
  }
  const keys=Array.from({length:part},(_,i)=>key(i));
  try{
    check(part*MAX_PART+bytes.length<=limit,'Choose a smaller file.',413);
    const segments=await Promise.all(keys.map(async k=>{
      const value=await db.staged(k);
      check(value,'The upload is incomplete. Please retry.',400);
      return value;
    }));
    bytes=Buffer.concat([...segments,bytes]);
    (await accounts()).auth.userOf(token);
    return await storeAsset(bytes,kind,name);
  }finally{await db.clearStage(keys).catch(()=>{})}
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
    const activating=action==='setup'||action==='setup-check';
    check(post?activating||['login','logout','password','team','upload','save'].includes(action):req.method==='GET'&&['site','session'].includes(action),'Page not found.',404);
    if(post)check(req.headers.get('origin')===(secure?'https://':'http://')+host&&req.headers.get('x-macron-admin')==='1','Use the sign-in page on this website.',403);
    if(action!=='login'&&!activating)check(/^[a-zA-Z0-9_-]{43}$/.test(token),'Sign in to continue.',401);
    check(process.env.DATABASE_URL&&(process.env.VERCEL_ENV==='production'||process.env.MACRON_CLOUD==='1'),'Admin access is disabled in previews.',503);
    let input;
    if(post&&action!=='upload'){
      check(req.headers.get('content-type')?.split(';')[0]==='application/json','Invalid request format.',415);
      const bytes=await requestBytes(req,120000);
      try{input=JSON.parse(bytes.toString('utf8'))}catch{check(false,'Invalid request.',400)}
      check(input&&typeof input==='object'&&!Array.isArray(input),'Invalid request.',400);
    }
    const {auth,persist}=await accounts({activating,signingIn:action==='login'});
    if(activating){
      if(action==='setup-check')return respond({valid:auth.validSetup(input.ticket)});
      check(auth.validSetup(input.ticket),'This activation link is invalid or has already been used.',403);
      const result=await auth.setup(input,'activation');
      // Only the first matching revision may replace the hashed invitation.
      await persist();
      return respond(result);
    }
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
    const status=[400,401,403,404,409,413,415,422,429,503].includes(error.status)?error.status:500;
    if(status===500)console.error('Admin operation failed',action,error.name,error.code);
    return respond({error:status===500?'Unable to complete this request. Try again.':error.message},status);
  }
}
module.exports={api};
