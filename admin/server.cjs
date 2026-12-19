'use strict';
process.env.NODE_ENV='production';
process.env.NEXT_TELEMETRY_DISABLED='1';
process.env.MACRON_PUBLIC_SEO='0';
const path=require('node:path'), fs=require('node:fs'), http=require('node:http'),crypto=require('node:crypto');
const {execFile}=require('node:child_process');
const root=path.resolve(__dirname,'..');
process.chdir(root);
const store=require('./store.cjs').createStore();
const {check}=store;
const host='127.0.0.1';
const port=Number(process.env.MACRON_PORT||41781);
const base='http://'+host+':'+port;

const prefix='/admin';
const statusFile=path.join(store.dir,'local-server.json');
const starter=crypto.randomBytes(32).toString('hex');
const {createAuth,MAX_AGE}=require('./auth.cjs');
const {authorize,canUpload}=require('./permissions.cjs');
const auth=createAuth(store.dir);
const cookieName='macron_session_'+port;
function launch(){
  const url=base+prefix+auth.firstLink();
  if(process.platform==='win32')execFile('explorer.exe',[url],{windowsHide:true},()=>{});
  else console.log('Admin sign-in '+base+prefix);
}
function setSession(res,value=''){
  res.setHeader('Set-Cookie',`${cookieName}=${value}; Path=${prefix}; HttpOnly; SameSite=Strict; Max-Age=${value?MAX_AGE:0}`);
}
function reply(res,data,status=200){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(data));
}
function send(res,file,type,method){
  check(fs.existsSync(file), 'File unavailable.',404);
  const headers={'Content-Type':type,'Content-Length':fs.statSync(file).size};
  res.writeHead(200,headers);
  if(method==='HEAD')return res.end();
  const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
}
async function read(req,limit=120000){
  check(Number(req.headers['content-length']||0)<=limit,'Choose a smaller file.',413);
  const chunks=[];let total=0;
  for await(const b of req){
    total+=b.length;check(total<=limit,'Choose a smaller file.',413);chunks.push(b);
  }
  return Buffer.concat(chunks);
}
async function json(req){
  check(req.headers['content-type']?.split(';')[0]==='application/json','Use a JSON request.',415);
  const bytes=await read(req);
  try{return JSON.parse(bytes.toString('utf8'))}catch{check(false,'Invalid request.')}
}

const adminFiles={
  '':['index.html','text/html; charset=utf-8'],
  '/':['index.html','text/html; charset=utf-8'],
  '/app.js':['app.js','text/javascript; charset=utf-8'],
  '/presence.js':['presence.js','text/javascript; charset=utf-8'],
  '/admin.css':['admin.css','text/css; charset=utf-8'],
  '/icons.svg':['icons.svg','image/svg+xml']
};
async function panel(req,res,url){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  check(url.pathname===prefix||url.pathname.startsWith(prefix+'/'),'Page not found.',404);
  const p=url.pathname.slice(prefix.length),method=req.method;
  if(Object.hasOwn(adminFiles,p)&&['GET','HEAD'].includes(method)){
    const [name,type]=adminFiles[p];return send(res,path.join(__dirname,name),type,method);
  }
  check(p.startsWith('/api/'),'Page not found.',404);
  const ip=req.socket.remoteAddress;
  const token=(req.headers.cookie||'').split(/;\s*/).find(v=>v.startsWith(cookieName+'='))?.split('=')[1];
  const site=(u,saved)=>reply(res,auth.snapshot(u.forceChange?{}:saved||store.view(store.get()),u));
  if(method==='GET'&&p==='/api/site')return site(auth.userOf(token,true));
  if(method==='GET'&&p==='/api/session'){
    const {id,revision}=auth.userOf(token,true,false);
    return reply(res,{id,revision});
  }
  check(method==='POST','Action unavailable.',405);
  check(req.headers.origin===base&&req.headers['x-macron-admin']==='1','Open the panel on this computer.',403);
  if(p==='/api/logout'){
    auth.logout(token);setSession(res);return reply(res,{ok:true});
  }
  if(p==='/api/upload'){
    const kind=url.searchParams.get('kind'),name=url.searchParams.get('name');
    const allowed=()=>check(canUpload(auth.userOf(token),kind,name),'You cannot upload this file.',403);
    allowed();
    const bytes=await read(req,(kind==='pdf'?32:20)*1024*1024);
    allowed();
    const file=await store.upload(bytes,name,kind);
    allowed();return reply(res,file);
  }
  const input=await json(req);
  check(input&&typeof input==='object'&&!Array.isArray(input),'Check the submitted fields.');
  if(p==='/api/setup-check')return reply(res,{valid:auth.validSetup(input.ticket)});
  if(p==='/api/setup')return reply(res,await auth.setup(input,ip));
  if(p==='/api/login'||p==='/api/password'){
    const result=p==='/api/login'?await auth.login(input,ip,token):await auth.change(token,input);
    setSession(res,result.token);return site(result.user);
  }
  if(p==='/api/team')return site(await auth.team(token,input));
  if(p==='/api/save'){
    const u=auth.userOf(token);
    authorize(u,input,store.get());
    return site(u,store.action(input,u.username));
  }
  check(false,'Page not found.',404);
}
async function start(){
  const app=require('next')({dev:false,dir:root,hostname:host,port});
  await app.prepare();
  const next=app.getRequestHandler();
  const server=http.createServer(async(req,res)=>{
    try{
      res.setHeader('X-Robots-Tag','noindex, nofollow');
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('X-Frame-Options','SAMEORIGIN');
      check(req.headers.host===host+':'+port&&req.socket.remoteAddress===host,'Local access only.',403);
      const url=new URL(req.url,base),p=url.pathname;
      check(url.origin===base,'Local access only.',403);
      if(p==='/__owner' && req.method==='POST' && req.headers['x-local-launch']===starter){
        if(!process.env.MACRON_TEST)launch();
        return reply(res,{launched:true});
      }
      if(p==='/admin'||p.startsWith('/admin/'))return await panel(req,res,url);
      check(['GET','HEAD'].includes(req.method),'Read only.',405);
      if(p.startsWith('/media/')){
        const m=store.locate(p);
        check(m,'File not found.',404);
        res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
        res.setHeader('Cache-Control','private, max-age=86400');
        return send(res,m.file,({jpg:'image/jpeg',webp:'image/webp',png:'image/png',pdf:'application/pdf'})[m.type],req.method);
      }
      if(store.rules.has(p)){
        const target=store.rules.get(p);
        res.writeHead(301,{Location:target+(target.includes('?')?'':url.search)});return res.end();
      }
      if(p==='/_next/image'||p.startsWith('/private/')||p.startsWith('/content/'))check(false,'File not found.',404);
      if(!p.startsWith('/_next/'))res.setHeader('Cache-Control','private, no-store');
      return await next(req,res);
    }catch(err){
      if(!err.status)console.error(err.message);
      if(!res.headersSent)reply(res,{error:err.status?err.message:'Could not complete the request. Check the local server.'},err.status||500);
      else res.destroy();
    }
  });
  server.on('error',async err=>{
    if(err.code==='EADDRINUSE'&&process.argv.includes('--open')){
      try{
        const running=JSON.parse(fs.readFileSync(statusFile,'utf8'));
        if(running.port===port){
          const r=await fetch(base+'/__owner',{method:'POST',redirect:'error',headers:{'x-local-launch':running.token}});
          if(r.ok)process.exit(0);
        }
      }catch{}
    }
    console.error('Port '+port+' is unavailable. Close the other preview or choose another MACRON_PORT.');
    process.exit(1);
  });
  server.listen(port,host,()=>{
    if(process.env.MACRON_FIRST_VIEW==='1'||process.env.MACRON_TEST==='1'){
      const fragment=auth.firstLink();
      if(fragment)fs.writeFileSync(path.join(store.dir,'first.open'),fragment,{mode:0o600});
    }
    fs.writeFileSync(statusFile,JSON.stringify({port,token:starter}),{mode:0o600});
    console.log('Macron website   '+base+'/\nAdmin panel      '+base+prefix+'\nKeep this window open. Press Ctrl+C to stop.');
    if(process.argv.includes('--open'))launch();
  });
}
start().catch(e=>{console.error(e);process.exit(1)});
