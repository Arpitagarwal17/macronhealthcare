
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {promisify}=require('node:util');
const {check,permissions,groups,isOwner,filterView}=require('./permissions.cjs');
const scrypt=promisify(crypto.scrypt);
const random=()=>crypto.randomBytes(32).toString('base64url');
const digest=v=>crypto.createHash('sha256').update(v).digest('hex');
const now=()=>new Date().toISOString();
const unauth='Sign in to continue.';
const badLogin='The username or password is incorrect.';
const MAX_AGE=8*3600, IDLE=30*60*1000;
const userFields=({id,username,role,permissions,active,lastLogin,created,revision,forceChange})=>({id,username,role,permissions,active,lastLogin,created,revision,forceChange});
function validUsername(input){
  const name=typeof input==='string'?input.trim():'';
  check(/^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$/.test(name),'Use 3–40 letters, numbers, dots, hyphens or underscores. Start with a letter or number.',400);
  return name;
}
function validPassword(pw,name){
  check(typeof pw==='string'&&Array.from(pw).length>=15&&pw.length<=128&&pw.trim().length>=15,'Use a password of 15 to 128 characters.',400);
  check(![name.toLowerCase(),'123456789012345','password123456789','1234567890123456'].includes(pw.toLowerCase())&&new Set(pw).size>=5,'Choose a less predictable password.',400);
}
let jobs=0;
async function derive(secret,salt){
  check(jobs<3,'Please try again in a moment.',429);
  jobs++;
  try{return await scrypt(secret,salt,64,{N:65536,r:8,p:2,maxmem:104857600})}finally{jobs--}
}
async function hashPassword(pw,user){
  validPassword(pw,user);
  const salt=random();
  return {method:'scrypt-65536-8-2',salt,hash:(await derive(pw,salt)).toString('hex')};
}
const dummy={salt:random(),hash:crypto.randomBytes(64).toString('hex')};
async function matches(pw,credentials=dummy){
  const p=typeof pw==='string'&&pw.length<=128?pw:'';
  return crypto.timingSafeEqual(await derive(p,credentials.salt),Buffer.from(credentials.hash,'hex'));
}
function createAuth(directory, backing){
  const accountFile=path.join(directory,'accounts.json');
  const setupFile=path.join(directory,'first.open');
  const sessions=new Map(backing?.sessions||[]),attempts=new Map(backing?.attempts||[]);
  const serialize=()=>({accounts:backing?.accounts,sessions:[...sessions],attempts:[...attempts]});
  let setupHash='',expiry=0;
  function read(){
    if(!backing&&!fs.existsSync(accountFile))return {users:[],log:[]};
    const data=backing?structuredClone(backing.accounts):JSON.parse(fs.readFileSync(accountFile,'utf8'));
    if(data.users.filter(u=>isOwner(u)&&u.active).length!==1)throw Error('Invalid account store');
    return data;
  }
  function write(data,by,action){
    data.log=[{time:now(),by,action},...data.log].slice(0,100);
    if(backing){backing.accounts=data;return}
    const temp=path.join(directory,random()+'.tmp');
    fs.writeFileSync(temp,JSON.stringify(data),{flag:'wx',mode:0o600,flush:true});
    fs.renameSync(temp,accountFile);
  }
  function firstLink(){
    if(read().users.length)return '';
    const secret=random();
    setupHash=digest(secret);expiry=Date.now()+30*60000;
    return '#setup='+secret;
  }
  function forgetSetup(){
    setupHash='';expiry=0;
    if(fs.existsSync(setupFile))fs.unlinkSync(setupFile);
  }
  function count(key,limit){
    const t=Date.now();
    for(const [k,v] of attempts)if(v.until<=t)attempts.delete(k);
    const entry=attempts.get(key)||{count:0,until:t+10*60*1000};
    check(entry.count<limit,'Too many attempts. Try again in 10 minutes.',429);
    entry.count++;attempts.set(key,entry);
  }
  function publicInfo(data,owner){
    return {users:data.users.filter(u=>u.role==='staff').map(userFields),accessLog:data.log.slice(0,25),groups};
  }
  function snapshot(view,u){
    if(u.forceChange)return {me:userFields(u),changeRequired:true};
    return {...filterView(view,u),me:userFields(u),...(isOwner(u)?publicInfo(read(),u):{rights:Object.fromEntries(groups.flatMap(g=>Object.entries(g.fields)).filter(([k])=>u.permissions.includes(k)))})};
  }
  function userOf(token,allowChange=false,touch=true){
    const id=digest(token||'');
    const session=sessions.get(id),t=Date.now();
    check(session&&session.until>t&&session.active+IDLE>t,unauth,401);
    const u=read().users.find(u=>u.id===session.user);
    check(u?.active&&u.revision===session.revision,unauth,401);
    check(!u.forceChange||allowChange,'Change your temporary password first.',403);
    if(touch&&(!backing||t-session.active>60000))session.active=t;
    return u;
  }
  function revoke(id){
    for(const [key,s]of sessions)if(s.user===id)sessions.delete(key);
  }
  function session(u,previous){
    const token=random(),t=Date.now();
    sessions.delete(digest(previous||''));
    for(const [k,s]of sessions)if(s.until<t||s.active+IDLE<t)sessions.delete(k);
    sessions.set(digest(token),{user:u.id,revision:u.revision,until:t+MAX_AGE*1000,active:t});
    return {user:u,token};
  }
  function validSetup(ticket){
    if(backing){
      const invitation=backing.setup;
      return !backing.accounts && !!invitation && Date.now()<invitation.expires &&
        typeof ticket==='string' && /^[A-Za-z0-9_-]{43}$/.test(ticket) &&
        crypto.timingSafeEqual(Buffer.from(digest(ticket),'hex'),Buffer.from(invitation.hash,'hex'));
    }
    return !backing&&!!setupHash&&Date.now()<expiry&&typeof ticket==='string'&&digest(ticket)===setupHash&&!fs.existsSync(accountFile);
  }
  async function setup(input,ip){
    count('setup:'+ip,8);
    const valid=()=>validSetup(input.ticket);
    check(valid(),backing?'The private activation link has expired or has already been used.':'This setup link has expired. Reopen the local launcher to continue.',403);
    const username=validUsername(input.username);
    const password=await hashPassword(input.password,username);
    check(valid(),'This setup link is no longer active.',409);
    const owner={id:crypto.randomUUID(),username,password,created:now(),role:'owner',permissions:[],active:true,forceChange:false,revision:1};
    const data={users:[owner],log:[]};write(data,username,'Created the super admin account');
    if(backing)delete backing.setup;
    else forgetSetup();
    return {created:true};
  }
  async function login(input,ip,old){
    const username=String(input.username||'').trim().toLowerCase().slice(0,64);
    const key='login:'+ip+':'+digest(username);
    count('traffic:'+ip,55);count(key,10);
    const before=read().users.find(u=>u.username.toLowerCase()===username);
    if(before)count('account:'+digest(username),20);
    const ok=await matches(input.password,before?.password);
    const data=read(),u=data.users.find(u=>u.id===before?.id);
    check(ok&&u?.active&&u.revision===before.revision,badLogin,401);
    attempts.delete(key); attempts.delete('account:'+digest(username));
    u.lastLogin=now();write(data,u.username,'Signed in');
    return session(u,old);
  }
  async function change(token,input){
    const before=userOf(token,true);const key='pw:'+before.id;count(key,10);
    check(await matches(input.current,before.password),'Check your current password.',400);
    check(input.current!==input.password,'Choose a different new password.',400);
    const pw=await hashPassword(input.password,before.username);
    userOf(token,true);
    const data=read(),u=data.users.find(u=>u.id===before.id);
    u.password=pw;u.forceChange=false;u.revision++;revoke(u.id);
    write(data,u.username,'Changed password');attempts.delete(key);
    return session(u,token);
  }
  async function team(token,cmd){
    const actor=userOf(token);
    check(isOwner(actor));
    const creating=cmd.op==='add';
    check(['add','update','remove','disable','enable','reset','revoke'].includes(cmd.op),'Unknown staff action.',400);
    check(!Object.hasOwn(cmd,'role'),'There can only be one super admin.',403);
    const name=creating||cmd.op==='update'?validUsername(cmd.username):'';
    if(cmd.op==='reset'){
      const previous=read().users.find(u=>u.id===cmd.id&&u.role==='staff');
      check(previous,'Select a staff account.');
      check(!(await matches(cmd.password,previous.password)),'Choose a different temporary password.',400);
    }
    const temp=creating||cmd.op==='reset'?await hashPassword(cmd.password,name):null;
    userOf(token);
    const data=read();
    let u=data.users.find(u=>u.id===cmd.id);
    if(creating){
      check(!cmd.id&&data.users.length<101,'Unable to add this account.',400);
      u={id:crypto.randomUUID(),role:'staff',created:now(),revision:0,active:true};
      data.users.push(u);
    }else{
      check(u&&u.role==='staff','Select a staff account.',403);
      check(cmd.revision===u.revision,'This account changed in another tab. Refresh the panel.',409);
    }
    if(name){
      check(!data.users.some(item=>item!==u&&item.username.toLowerCase()===name.toLowerCase()),'That username is already in use.',409);
      u.username=name;u.permissions=permissions(cmd.permissions);
    }
    if(temp){
      validPassword(cmd.password,u.username);
      u.password=temp;u.forceChange=true;
    }
    if(cmd.op==='disable'||cmd.op==='enable')u.active=cmd.op==='enable';
    if(cmd.op==='remove')data.users=data.users.filter(item=>item.id!==u.id);
    const verbs={add:'Added',update:'Changed permissions for',remove:'Removed',disable:'Disabled',enable:'Enabled',reset:'Reset password for',revoke:'Signed out'};
    u.revision++;revoke(u.id);
    write(data,actor.username,verbs[cmd.op]+' '+u.username);
    return actor;
  }
  return {serialize,read,validSetup,firstLink,forgetSetup,setup,login,team,change,userOf,snapshot,logout:token=>sessions.delete(digest(token||''))};
}
module.exports={createAuth,MAX_AGE};
