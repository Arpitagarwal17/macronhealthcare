
'use strict';
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const app=$('#app'),modal=$('#confirm');
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const ic=(name,n=18)=>`<svg class="icon" width="${n}" height="${n}" aria-hidden="true"><use href="/admin/icons.svg#${name}"/></svg>`;
const clean=v=>String(v??'').toLowerCase().replace(/[^a-z0-9]+/g,'');
const slugify=v=>String(v??'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80).replace(/-+$/,'');
const logo=()=>`<img class="logo" src="${esc(db?.site?.brand?.logo||'/care/macron-blue.svg')}" alt="Macron Health Care">`;
const btn=(key,icon,label,cls='light',extra='')=>`<button type="button" data-do="${esc(key)}" class="btn ${cls}" ${extra}>${ic(icon)}${esc(label)}</button>`;
const tiny=(key,icon,label,extra='')=>`<button type="button" data-do="${esc(key)}" class="tiny" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${ic(icon)}</button>`;
const view=(href,label='View website',cls='light')=>`<a class="btn ${cls}" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}${ic('ArrowUpRight',17)}</a>`;
const sorted=p=>p.brandName+' '+p.dosageForm;
const options=(values,selected)=>values.map(opt=>{const [k,v]=Array.isArray(opt)?opt:[opt,opt];return `<option value="${esc(k)}" ${k===selected?'selected':''}>${esc(v)}</option>`}).join('');
let db,route='products',busy=false,dirty=false,editing=null,sectionKey=null,sectionData,toastTimeout,stash=new Map();
const filters={tab:'all',category:'',text:'',sort:'name',page:1};
const size=12;
const pages=[
  ['products','Products','Package','/product-portfolio'],
  ['hero','Home page','House','/'],['about','About us','Building2','/about'],
  ['company','Contact & company','Phone','/contact'],['documents','Portfolio & PDFs','Files','/product-portfolio'],
  ['seo','SEO & Google Search','Globe','/'],
  ['visibility','Visibility','Eye','/'],['brand','Appearance','Palette','/'],['privacy','Policies','ShieldCheck','/privacy-policy'],
  ['history','Change history','History','/'],['team','Staff access','UsersRound','/'],['account','My account','CircleUserRound','/']
];
const groups={
  documents:[['documents','PDF downloads'],['catalogue','Portfolio & Visual Aids']],
  hero:[['hero','Banner & brands'],['categories','Product categories'],['home','Home sections'],['presence','Our Presence']],
  company:[['company','Contact details'],['profile','Company Information']],
  about:[['about','Story & leadership'],['principles','Mission & vision']],
  privacy:[['privacy','Privacy policy'],['terms','Terms & conditions'],['cookies','Cookie policy']]
};
const pageRoot=key=>['member','invite'].includes(key)?'team':['new','edit'].includes(key)?'products':Object.keys(groups).find(k=>groups[k].some(g=>g[0]===key))||key;
const status=p=>{
  const name=({visible:'Visible',hidden:'Hidden',draft:'Draft',trash:'Deleted'})[p.status];
  if(!can('publish')||p.status==='draft'||p.status==='trash')return `<span class="status ${p.status}">${name}</span>`;
  const next=p.status==='visible'?'hidden':'visible';
  const action=(next==='hidden'?'Hide ':'Show ')+p.brandName;
  return `<button type="button" data-do="${next}:${esc(p.slug)}" class="status ${p.status}" aria-label="${esc(action)}" title="${esc(action)}">${name}${ic('ChevronDown',12)}</button>`;
};
const thumb=(p,visual)=>{const src=visual?p.visualAidImage:p.productImages?.[0]?.src;if(!src)return '';return src.startsWith('/media/')?src.replace(/\.jpg$/,'.webp'):`/catalog/${visual?'aids':'photos'}/${p.path}${visual?'-visual-aid':''}.webp`};
const thumbImage=(p,aid=false)=>{const src=thumb(p,aid);return src?`<img loading="lazy" alt="${esc(p.brandName+(aid?' visual aid':' photo'))}" src="${esc(src)}">`:`<span class="missing">${ic('Image',21)}</span>`};
const lookup=id=>db.products.find(p=>p.slug===id);
function notice(message,error=false,undo=''){
  const bar=$('#snack');clearTimeout(toastTimeout);
  bar.className='show'+(error?' error':'');
  bar.innerHTML=ic(error?'CircleAlert':'CircleCheck',20)+`<span>${esc(message)}</span>`+(undo?`<button data-do="restore:${esc(undo)}">Undo</button>`:'');
  toastTimeout=setTimeout(()=>bar.className='',undo?8500:4100);
}
async function call(path,payload,raw){
  const response=await fetch(basePath+'/api/'+path,{method:payload||raw?'POST':'GET',cache:'no-store',credentials:'same-origin',
    headers:{'X-Macron-Admin':'1',...(payload?{'Content-Type':'application/json'}:{})},body:raw|| (payload?JSON.stringify(payload):undefined)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){const error=new Error(data.error||'The server could not complete this request.');error.status=response.status;throw error}
  return data;
}
function ask(title,copy,action,destructive=false){
  return new Promise(resolve=>{
    modal.innerHTML=`<form method="dialog"><div class="seal ${destructive?'red':''}">${ic(destructive?'Trash2':'History',23)}</div><h2 id="question">${esc(title)}</h2><p>${esc(copy)}</p><div class="row end"><button class="btn light" value="no" autofocus>Cancel</button><button class="btn ${destructive?'danger':'primary'}" value="yes">${esc(action)}</button></div></form>`;
    modal.setAttribute('aria-labelledby','question');
    modal.onclose=()=>resolve(modal.returnValue==='yes');
    modal.returnValue='no';modal.showModal();
  });
}

const basePath='/admin';
const owner=()=>db?.me?.role==='owner';
const can=k=>owner()||!!db?.me?.permissions.includes(k);
const editExisting=()=>['details','pricing','media','seo','publish'].some(can);
const sectionRights={hero:'home',home:'home',presence:'home',categories:'home',about:'about',principles:'about',company:'company',profile:'company',documents:'documents',catalogue:'catalogue',brand:'brand',visibility:'visibility',privacy:'policies',terms:'policies',cookies:'policies'};
function allowedPage(id){
  if(id==='seo')return !!db?.search?.rows?.length;
  if(id==='account')return true;
  if(id==='team'||id==='invite'||id==='member'||id==='history')return owner();
  if(id==='new')return can('create');
  if(id==='edit')return editExisting();
  if(id==='products')return editExisting()||can('trash')||can('create');
  return Object.hasOwn(sectionRights,id)&&can(sectionRights[id]);
}
const navKey=id=>id==='documents'&&!can('documents')?'catalogue':id;
const firstPage=()=>pages.map(([id])=>navKey(id)).find(allowedPage)||'account';
const roleText=()=>owner()?'Super admin':'Staff';
const userField=(value='')=>field('Username','username',value,{extra:'autocapitalize="none" spellcheck="false" autocomplete="username" minlength="3" pattern="[A-Za-z0-9][A-Za-z0-9._\\x2d]{2,39}" title="Use 3 to 40 letters, numbers, dots, underscores or hyphens." ',max:40});
function secret(label,name='password',mode='new-password',help=''){
  const id='credential-'+name;
  return `<div class="field secret"><label for="${id}">${esc(label)}</label><div>
    <input id="${id}" name="${name}" type="password" autocomplete="${mode}" ${mode==='new-password'?'minlength="15"':''} maxlength="128" required>
    <button type="button" class="tiny" data-reveal="${id}" aria-label="Show ${esc(label.toLowerCase())}">${ic('Eye',18)}</button>
    </div>${help?`<small>${esc(help)}</small>`:''}</div>`;
}
const pwTip='Use at least 15 characters. A phrase of several words works well.';
const newPassword=()=>secret('New password','password','new-password',pwTip)+secret('Confirm new password','confirm');
function problem(form,message){
  const node=form.querySelector('.problem');
  node.textContent=message;
  if(message)node.scrollIntoView({block:'nearest'});
}
const errorLine='<p class="problem" role="alert"></p>';
const submit=(label,icon='Check')=>`<button type="submit" class="btn primary">${ic(icon,18)}${esc(label)}</button>`;
const checkMatch=v=>{if(v.confirm!==undefined&&v.password!==v.confirm)throw Error('The passwords do not match. Please try again.')};
function bindSubmit(selector,fn,track=false){
  const form=$(selector);
  if(track)form.addEventListener('input',()=>dirtyState());
  form.onsubmit=async e=>{
    e.preventDefault();
    if(busy)return;
    const values=new FormData(form);
    const btn=form.querySelector('button[type=submit]');
    try{
      busy=true;btn.disabled=true;
      problem(form,'');
      const v=Object.fromEntries(values);checkMatch(v);
      await fn(v,values);
    }catch(err){
      if(err.status===401&&db)login('Your session has ended. Please sign in again.');
      else problem(form,err.message);
    }finally{busy=false;btn.disabled=false}
  };
}
function clearPrivate(){
  if(modal.open)modal.close('no');
  modal.replaceChildren();
  $('#snack').className='';$('#snack').replaceChildren();
  document.body.classList.remove('rail-open');
  db=null;editing=null;sectionData=null;sectionKey=null;dirty=false;clearFiles();resetFilters();
}
function login(message='',name='',ticket='',success=false){
  clearPrivate();
  const setup=!!ticket;
  const title=setup?'Create your super admin':'Admin sign-in';
  document.title=title+' · Macron Health Care';
  app.innerHTML=`<div class="signin"><form id="login" method="post">${logo()}
    <h1>${title}</h1><p>${setup?'Choose your username and a new password. Creating your account will sign you in.':'Sign in to manage the Macron Health Care website.'}</p>
    ${message?`<div class="auth-note ${success?'ok':''}" role="status">${ic(success?'CircleCheck':'Info',18)}<span>${esc(message)}</span></div>`:''}
    <div class="credential-inputs">${userField(name)}
      ${setup?secret('Password','password','new-password',pwTip)+secret('Confirm password','confirm'):secret('Password','password','current-password')}
    </div>${errorLine}${submit(setup?'Create account':'Sign in',setup?'UserRoundCheck':'LockKeyhole')}
    <a href="/">View website ${ic('ArrowUpRight',16)}</a></form></div>`;
  bindSubmit('#login',async v=>{
    const data={username:v.username,password:v.password};
    if(ticket){
      await call('setup',{...data,ticket});
      sessionStorage.removeItem('macron.setup');
      history.replaceState(null,'',basePath);
      try{
        db=await call('login',data);
      }catch{
        login('Account created. Sign in with your new password.',v.username,'',true);
        return;
      }
      openAccount();
      return;
    }
    db=await call('login',data);openAccount();
  });
  $('#login [name='+(name?'password':'username')+']').focus({preventScroll:true});
}
function openAccount(){
  sessionStorage.removeItem('macron.setup');
  if(!db.changeRequired){draw();return}
  document.title='Change password · Macron Health Care';
  app.innerHTML=`<div class="signin"><form id="temporary" method="post">${logo()}<h1>Choose a new password</h1>
    <p>Replace your temporary password to finish signing in as <b>${esc(db.me.username)}</b>.</p>
    <input type="hidden" name="username" value="${esc(db.me.username)}" autocomplete="username">
    <div class="credential-inputs">${secret('Temporary password','current','current-password')}${newPassword()}</div>
    ${errorLine}${submit('Change password and sign in','KeyRound')}<button class="signout-link" type="button" data-do="logout">Sign out</button>
    </form></div>`;
  bindSubmit('#temporary',updatePassword);
}
async function updatePassword(v){
  db=await call('password',{current:v.current,password:v.password});
  dirtyState(false);draw();notice('Your password has been changed.');
}
function profile(){
  $('#body').innerHTML=`<div class="account-layout">
    <section class="surface member-summary">${person(db.me,roleText())}
      <div class="current-rights"><h2>Access</h2>
      ${owner()?'<p>All website settings and staff accounts</p>':!db.me.permissions.length?'<p>No website permissions assigned yet.</p>':db.me.permissions.map(k=>`<p>${ic('Check',15)}${esc(db.rights[k])}</p>`).join('')}</div>
      ${btn('logout','LogOut','Sign out','light')}
    </section>
    <form class="surface block" method="post" id="accountPassword"><h2>Change password</h2>
      <input type="hidden" name="username" value="${esc(db.me.username)}" autocomplete="username">
      <div class="credential-inputs">${secret('Current password','current','current-password')}${newPassword()}</div>
      ${errorLine}${submit('Update password','KeyRound')}</form></div>`;
  bindSubmit('#accountPassword',updatePassword);
}
document.addEventListener('click',event=>{
  const reveal=event.target.closest('[data-reveal]');
  if(!reveal)return;
  const input=document.getElementById(reveal.dataset.reveal);
  const show=input.type==='password';
  input.type=show?'text':'password';
  reveal.setAttribute('aria-label',(show?'Hide ':'Show ')+reveal.closest('.secret').querySelector('label').textContent.toLowerCase());
  reveal.innerHTML=ic(show?'EyeOff':'Eye',18);
});
const when=t=>t?new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):'Never signed in';
function person(user,subtitle){
  return `<div class="person"><span class="avatar">${esc(user.username[0].toUpperCase())}</span><div><b>${esc(user.username)}</b><small>${esc(subtitle)}</small></div></div>`;
}
function teamList(){
  const state=u=>!u.active?'Disabled':u.forceChange?'First sign-in':'Active';
  const row=u=>`<div class="staff-row">
    ${person(u,u.username===db.me.username?'Super admin · You':u.permissions.length===1?'1 permission':u.permissions.length+' permissions')}
    <span class="tag ${u.active?u.forceChange?'pending':'enabled':''}">${state(u)}</span>
    <small>${u.lastLogin?'Last sign-in · '+when(u.lastLogin):'Never signed in'}</small>
    <a class="btn light compact" href="#member/${u.id}" aria-label="Edit ${esc(u.username)}">${ic('Pencil',15)}Edit</a>
    </div>`;
  $('#body').innerHTML=`<div class="team-body stack">
    <div class="surface staff-list">
      <div class="owner-row">${person(db.me,'Super admin · You')}<span class="tag owner-tag">${ic('ShieldCheck',16)}Full access</span></div>
      ${db.users.length?db.users.map(row).join(''):`<div class="empty-staff"><div class="seal">${ic('UsersRound',25)}</div><h2>Give staff their own sign-in</h2>
       <p>Choose who can edit products, update prices or manage pages.</p><a class="btn light" href="#invite">${ic('UserRoundPlus')}Add your first staff member</a></div>`}
    </div>
    <details class="surface advanced audit"><summary>${ic('History',19)}Recent account activity${ic('ChevronDown')}</summary>
      ${db.accessLog.map(log=>`<div class="audit-log"><span><b>${esc(log.by)}</b> · ${esc(log.action)}</span><small>${when(log.time)}</small></div>`).join('')}
    </details></div>`;
}

function memberForm(id){
  const u=id?db.users.find(x=>x.id===id):null;
  if(id&&!u){history.replaceState(null,'','#team');draw();return}
  const list=db.groups.map((group,i)=>`<div class="permission-section">
    <h3>${ic(i?'PanelsTopLeft':'Package',19)}${esc(group.title)}</h3>
    ${Object.entries(group.fields).map(([k,label])=>`<label class="permission">
      <input type="checkbox" name="permissions" value="${k}" ${u?.permissions.includes(k)?'checked':''}><span>${esc(label)}</span></label>`).join('')}
    </div>`).join('');
  $('#body').innerHTML=`<div class="stack team-body">
    <form class="stack" id="staffEditor" method="post">
      <section class="surface block">
        <h2>Staff account</h2>
        <div class="staff-id">${userField(u?.username)}
        ${u?`<div><span class="tag ${u.active?'enabled':''}">${u.active?'Enabled':'Disabled'}</span></div>`:secret('Temporary password','password','new-password','At least 15 characters. They’ll change it on first sign-in.')}</div>
      </section>
      <section class="surface block"><div class="row spread"><h2>Permissions</h2><span id="permission-count"></span></div>
        <p class="hint">Select the changes this person can make. Only you can manage staff or restore the whole site.</p>
        <div class="permission-groups">${list}</div>
        ${errorLine}<div class="row end"><a href="#team" class="btn light">Cancel</a>${submit(u?'Save changes':'Create staff account',u?'Check':'UserRoundPlus')}</div>
      </section>
    </form>
    ${u?`<section class="surface block account-controls">
      <h2>Account controls</h2>
      <div class="row">${btn('reset-password','KeyRound','Reset password')}${u.active?btn('force-logout','LogOut','Sign out everywhere'):''}
      ${btn('toggle-account',u.active?'UserRoundX':'UserRoundCheck',u.active?'Disable account':'Enable account')}${btn('delete-account','Trash2','Remove','subtle remove')}</div>
      <form hidden id="resetPassword" method="post"><input type="hidden" name="username" value="${esc(u.username)}" autocomplete="username">
        ${secret('New temporary password','password','new-password','At least 15 characters. They’ll change it on next sign-in.')}
        ${errorLine}${submit('Set temporary password','Check')}</form>
    </section>`:''}
    </div>`;
  const count=()=>$('#permission-count').textContent=$$('.permission input:checked').length+' selected';
  $('#staffEditor').onchange=count;count();
  const ref=u?{id:u.id,revision:u.revision}:{};
  bindSubmit('#staffEditor',async(v,form)=>{
    const op=u?'update':'add';
    if(u&&!(await ask('Save changes for '+u.username+'?','This signs them out so the new permissions apply on their next sign-in.','Save changes')))return;
    await updateTeam({op,...ref,username:v.username,permissions:form.getAll('permissions'),...(!u?{password:v.password}:{})},u?'Staff access updated.':'Account created. Share the temporary password privately.');
  },true);
  if(!u)return;
  bindSubmit('#resetPassword',async v=>{
    if(!await ask('Reset password for '+u.username+'?','This will end all their signed-in sessions.','Reset password'))return;
    await updateTeam({op:'reset',...ref,password:v.password},'Temporary password set.');
  });
  $('.account-controls').addEventListener('click',async event=>{
    const a=event.target.closest('[data-do]')?.dataset.do;
    if(!a||busy)return;
    if(a==='reset-password'){
      const f=$('#resetPassword');f.hidden=!f.hidden;
      if(!f.hidden)f.querySelector('input[type=password]')?.focus();
      else f.reset();
      return;
    }
    const [op,title,msg,label]={
      'delete-account':['remove','Remove '+u.username+'?','This permanently removes their sign-in. Their website edits stay in place.','Remove'],
      'toggle-account':u.active?['disable','Disable '+u.username+'?','They will be signed out and unable to sign back in.','Disable']:['enable','Enable '+u.username+'?','They can sign in with their assigned permissions.','Enable'],
      'force-logout':['revoke','Sign out '+u.username+'?','They’ll need to enter their username and password again.','Sign out']
    }[a];
    if(!(await ask(title,msg+(dirty?' Unsaved permission changes will be discarded.':''),label,op==='remove')))return;
    try{busy=true;await updateTeam({op,...ref},'Staff access updated.')}
    catch(e){if(e.status===401)login('Please sign in again.');else notice(e.message,true)}
    finally{busy=false}
  });
}
async function updateTeam(input,message){
  db=await call('team',input);
  dirtyState(false);history.replaceState(null,'','#team');draw();notice(message);
}
function dirtyState(flag=true){
  dirty=flag;
  if($('#unsaved'))$('#unsaved').hidden=!flag;
}
async function go(hash){
  if(busy)return;
  if(dirty&&!(await ask('Discard unsaved changes?','Your last saved version will stay on the website.','Discard changes',true)))return;
  history.pushState(null,'','#'+hash);draw();
}
function draw(){

  if(!db||db.changeRequired)return;
  const [key,slug]=location.hash.slice(1).split('/');
  route=key||firstPage();
  if(!allowedPage(route)||route==='member'&&!slug){
    history.replaceState(null,'','#'+firstPage());route=firstPage();
  }
  let [active,title,,href]=pages.find(p=>p[0]===pageRoot(route))||pages[0];
  if(route==='member')title='Edit staff access';
  if(route==='invite')title='Add staff';
  if(active==='documents'&&!can('documents'))title='Portfolio & Visual Aids';
  if(active==='documents'&&!can('catalogue'))title='PDF downloads';
  searchRow=route==='seo'?(db.search.rows.find(r=>r.key===slug)||db.search.rows[0]):null;
  if(searchRow)href=searchRow.status&&searchRow.status!=='visible'?'/':searchRow.path;
  const editor=route==='edit'||route==='new';
  editing=route==='edit'?lookup(slug):null;
  if(route==='edit'&&(!editing||editing.status==='trash')){history.replaceState(null,'','#products');draw();return}
  if(route==='terms')href='/terms-and-conditions';
  if(route==='cookies')href='/cookie-policy';
  if(route==='principles')href='/about#quality';
  if(route==='principles'&&!['mission','vision','values'].some(k=>db.site.visibility[k]))href='/about';
  if(route==='home')href=db.site.home.showAbout?'/#about-us':db.site.home.showCare?'/#patients-and-doctors':'/';
  if(route==='presence')href=db.site.presence.showPresence?'/#our-presence':'/';
  if(route==='profile')href='/company-info';
  if(route==='categories')href=db.site.visibility.categories?'/#portfolio':'/';
  if(editor)title=editing?'Edit product':'Add product';
  sectionKey=Object.hasOwn(sectionRights,route)?route:null;
  sectionData=sectionKey?structuredClone(db.site[sectionKey]):null;
  dirty=false;clearFiles();if($("#snack button"))$("#snack").replaceChildren();$("#snack").className="";document.body.classList.remove('rail-open');

  const nav=pages.filter(([id])=>allowedPage(navKey(id))).map(([id,label,icon],i)=>`${i===0?'<small>Manage</small>':id==='team'||id==='account'&&!owner()?'<small>Access</small>':''}
    <a href="#${navKey(id)}" ${active===id?'aria-current="page"':''}>${ic(icon,19)}${id==='documents'&&!can('documents')?'Portfolio & Visual Aids':id==='documents'&&!can('catalogue')?'PDF downloads':label}</a>`).join('');
  const pageView=editor?(editing?.status==='visible'?view('/product-portfolio/'+editing.path,'View product'):''):['products','team','account','history'].includes(active)?view('/'):view(href,'View page');
  app.innerHTML=`<div id="veil" data-do="close-menu"></div><aside id="rail">
    <div class="identity"><a href="#${firstPage()}">${logo()}</a>${tiny('close-menu','X','Close menu')}</div>
    <nav>${nav}</nav>
    <div class="user"><div class="avatar">${esc(db.me.username[0].toUpperCase())}</div><a href="#account"><b>${esc(db.me.username)}</b><span>${roleText()}</span></a>${tiny('logout','LogOut','Sign out')}</div>
  </aside><main>
    <header class="top"><div class="row">${tiny('menu','Menu','Open menu')}<span class="top-label">Website admin</span>${ic('ChevronRight',15)}<b>${esc(editor?'Products':title)}</b></div>
      <div class="row top-actions"><span id="unsaved" hidden>Unsaved changes</span>${pageView}</div>
    </header>
    <div class="canvas">
      <div class="title">${editor?`<div class="row">${tiny('products','ArrowLeft','Back to products')}<h1>${title}</h1></div>`:`<h1>${title}</h1>`}
      ${editor||sectionKey||searchRow?`<div class="row">${editor?btn('products','X','Cancel','light cancel'):''}<button id="save" form="editor" class="btn primary">${ic('Check')} ${editor&&!editing?can('publish')?'Add product':'Save draft':'Save changes'}</button></div>`:
       route==='team'?`<a href="#invite" class="btn primary">${ic('UserRoundPlus',19)}Add staff</a>`:active==='products'&&can('create')?`<a href="#new" class="btn primary">${ic('Plus',19)}Add product</a>`:''}</div>
      ${groups[active]?.filter(([id])=>allowedPage(id)).length>1?`<div class="tabs sections">${groups[active].filter(([id])=>allowedPage(id)).map(([id,label])=>`<a href="#${id}" ${id===route?'aria-current="page"':''}>${label}</a>`).join('')}</div>`:''}
      <div id="body"></div></div>
    </main>`;
  const selectedTab=$('.tabs.sections [aria-current="page"]');
  if(selectedTab)selectedTab.parentElement.scrollLeft=Math.max(0,selectedTab.offsetLeft-selectedTab.parentElement.offsetLeft-16);
  document.title=title+' · Macron admin';
  if(searchRow)searchEditor();
  else if(editor)productEditor();
  else if(sectionKey)settings();
  else if(active==='history')historyPage();
  else if(route==='account')profile();
  else if(route==='team')teamList();
  else if(active==='team')memberForm(route==='member'?slug:null);
  else catalogue();
  window.scrollTo(0,0);
  const form=$('#editor');
  if(form)form.onsubmit=save;
}
function catalogue(){
  $('#body').innerHTML=`<section class="surface inventory">
    <div class="tabs" id="tabs"></div>
    <div class="tools">
      <label class="search">${ic('Search',19)}<input type="search" id="search" value="${esc(filters.text)}" placeholder="Search products or ingredients" aria-label="Search products or ingredients"></label>
      <div class="row">
        <label class="select filter">${ic('ListFilter')}<select aria-label="Category" id="filter">${options([['','All categories'],...db.categories],filters.category)}</select>${ic('ChevronDown',15)}</label>
        <label class="select sort">${ic('ArrowDownUp',16)}<select id="sort" aria-label="Sort by">${options([['name','A to Z'],['reverse','Z to A'],['new','Recently edited']],filters.sort)}</select>${ic('ChevronDown',15)}</label>
      </div>
    </div>
    <div id="results"></div></section>`;
  $('#search').oninput=e=>{filters.text=e.target.value;filters.page=1;list()};
  $('#filter').onchange=e=>{filters.category=e.target.value;filters.page=1;list()};
  $('#sort').onchange=e=>{filters.sort=e.target.value;filters.page=1;list()};
  list();
}
function list(){
  const accept=(p,k)=>k==='all'?p.status!=='trash':p.status===k;
  $('#tabs').innerHTML=[['all','All products'],['hidden','Hidden'],['draft','Drafts'],['trash','Trash']].filter(([k])=>k!=='trash'||can('trash')).map(([k,label])=>`<button data-do="tab:${k}" aria-pressed="${filters.tab===k}">${k==='trash'?ic('Trash2',15):''}${label}<span>${db.products.filter(p=>accept(p,k)).length}</span></button>`).join('');
  const q=clean(filters.text);
  const items=db.products.filter(p=>accept(p,filters.tab)&&(!filters.category||p.category===filters.category)&&(!q||[p.path,p.brandName,p.composition,p.dosageForm,p.category,p.area].some(t=>clean(t).includes(q))));
  const byName=(a,b)=>sorted(a).localeCompare(sorted(b),'en',{numeric:true,sensitivity:'base'});
  items.sort((a,b)=>filters.sort==='new'?(b.updated||'').localeCompare(a.updated||'')||byName(a,b):filters.sort==='reverse'?byName(b,a):byName(a,b));
  const n=items.length;
  const pages=Math.ceil(n/size);
  filters.page=Math.max(1,Math.min(pages,filters.page));
  const start=(filters.page-1)*size;
  const rows=items.slice(start,start+size).map(p=>{
    const trashed=p.status==='trash';
    const name=esc(p.brandName);
    const main=`<span class="preview">${thumbImage(p,!p.productImages?.length)}</span><span class="ptext"><strong>${name}</strong><span>${esc(p.dosageForm)}</span></span>`;
    return `<div class="tr" role="row">
      <div role="cell" class="product">${trashed||!editExisting()?`<div class="brand-row">${main}</div>`:`<a class="brand-row" href="#edit/${p.slug}" aria-label="Edit ${name}">${main}</a>`}</div>
      <div role="cell" class="category">${esc(p.category)}</div>
      <div role="cell" class="slide">${p.visualAidImage?`<a href="${p.status==='visible'?'/doctor-presentation/'+p.path:esc(p.visualAidImage)}" target="_blank" rel="noopener" aria-label="Open ${name} visual aid">${thumbImage(p,true)}${ic('ArrowUpRight',14)}</a>`:'<span>—</span>'}</div>
      <div role="cell">${status(p)}</div>
      <div role="cell" class="row end operations">${trashed?btn('restore:'+p.slug,'RotateCcw','Restore','light compact'):`
        ${editExisting()?`<a href="#edit/${p.slug}" class="tiny" aria-label="Edit ${name} details" title="Edit product">${ic('Pencil',17)}</a>`:''}${can('trash')?tiny('trash:'+p.slug,'Trash2','Delete '+p.brandName):''}`}</div>
    </div>`;
  }).join('');
  $('#results').innerHTML=n?`<div class="table" role="table" aria-label="Products"><div class="tr th" role="row"><span role="columnheader">Product</span><span role="columnheader" class="category">Category</span><span role="columnheader" class="slide">Visual aid</span><span role="columnheader">Status</span><span role="columnheader">Actions</span></div>${rows}</div>
    <div class="pager"><span>${start+1}–${Math.min(n,start+size)} of ${n} products</span><div class="row">
    ${tiny('prev','ChevronLeft','Previous page',filters.page===1?'disabled':'')}<b>${filters.page} / ${pages}</b>${tiny('next','ChevronRight','Next page',filters.page===pages?'disabled':'')}</div></div>`:
    `<div class="empty">${ic(filters.tab==='trash'?'Trash2':'Package',34)}<h2>${filters.text||filters.category?'No matching products':filters.tab==='trash'?'Trash is empty':filters.tab==='draft'?'No drafts yet':'No products yet'}</h2>${filters.text||filters.category?btn('reset','X','Clear filters'):''}</div>`;
}


const filePreviews=new Map();
function release(key){
  if(filePreviews.get(key)?.startsWith('blob:'))URL.revokeObjectURL(filePreviews.get(key));
  filePreviews.delete(key);
}
function clearFiles(){
  for(const key of filePreviews.keys())release(key);
  stash.clear();
}
function field(label,name,value='',params={}){
  const {type='text',rows=0,required=true,extra='',choices,placeholder='',max=1500,hint='',wide=false}=params;
  const attributes=`name="${esc(name)}" id="i-${esc(slugify(name))}" ${required?'required':''} ${extra} maxlength="${max}" placeholder="${esc(placeholder)}"`;
  const control=choices?`<select ${attributes}>${options(choices,value)}</select>`:rows?`<textarea rows="${rows}" ${attributes}>${esc(value)}</textarea>`:`<input ${attributes} type="${type}" value="${esc(value)}">`;
  return `<label class="field ${wide?'wide':''}"><span>${esc(label)}</span>${control}${hint?`<small>${esc(hint)}</small>`:''}</label>`;
}
function block(title,html,subtitle='',cls=''){
  return `<section class="surface block ${cls}"><h2>${esc(title)}</h2>${subtitle?`<p class="hint">${esc(subtitle)}</p>`:''}<div class="fields">${html}</div></section>`;
}
function uploadBox(name,label,kind){
  const initial=name==='shareImage'?searchRow.image?.src||'':sectionKey?sectionData[name]||'':name==='photo'?editing?.productImages?.[0]?.src||'':editing?.visualAidImage||'';
  const pdf=kind==='pdf';
  return `<div class="media media-${kind}" data-field="${name}" data-kind="${kind}" data-src="${esc(initial)}">
    <div class="mhead"><b>${esc(label)}</b><span>${pdf?'PDF · 32 MB':'JPG, PNG, WebP · 20 MB'}</span></div>
    <div class="drop"></div>
    <input type="file" id="upload-${name}" aria-label="Upload ${esc(label)}" accept="${pdf?'application/pdf':'image/png,image/jpeg,image/webp'}" hidden>
    <div class="mfoot"></div></div>`;
}
function paintMedia(el){
  const {field:name,kind,src}=el.dataset;
  const file=stash.get(name),pdf=kind==='pdf';
  const current=stash.has(name)?filePreviews.get(name):src;
  const label=el.querySelector('b').textContent;
  const nameOfFile=file?.name||src.split('/').pop().split('?')[0];
  const content=pdf?`<span class="file">${ic('FileText',24)}${esc(nameOfFile)}</span>`:`<img src="${esc(current)}" alt="${esc(label)} preview">`;
  el.querySelector('.drop').innerHTML=current?content:`<button class="empty-upload" data-do="pick:${name}" type="button">${ic('ImagePlus',24)}<span>Choose image</span><small>or drop it here</small></button>`;
  el.querySelector('.mfoot').innerHTML=current?
    btn('pick:'+name,'Upload','Replace','subtle')+
    (sectionKey?(pdf&&!file?view(src,'Open PDF','subtle'):'')+(file?btn('undo:'+name,'RotateCcw','Undo','subtle'):''):btn('remove:'+name,'Trash2','Remove','subtle remove')):
    (src?btn('undo:'+name,'RotateCcw','Undo removal','subtle'):'');
  if(name==='shareImage')$('#result-image').src=current||searchRow.defaultImage.src;
  if(sectionKey==='categories')paintCategory(el);
  if(sectionKey==='brand')paintBrand(current);
}
function chooseFile(el,file){
  if(!file||busy)return;
  const {field:name,kind}=el.dataset;
  const pdf=kind==='pdf',limit=pdf?32:20;
  if(!file.size||file.size>limit*1024*1024)return notice('Select a file up to '+limit+' MB.',true);
  if(!(pdf?file.type==='application/pdf':/^image\/(jpeg|png|webp)$/.test(file.type)))return notice(pdf?'Choose a PDF document.':'Choose a JPG, PNG or WebP image.',true);
  release(name);stash.set(name,file);
  if(!pdf)filePreviews.set(name,URL.createObjectURL(file));
  else filePreviews.set(name,'pdf');
  dirtyState();paintMedia(el);
}
function bindForm(){
  const form=$('#editor');
  const mark=e=>{if(e.target.type!=='file'&&!e.target.closest('.coverage'))dirtyState()};
  form.addEventListener('input',mark);
  form.addEventListener('change',mark);
  for(const el of $$('.media')){
    paintMedia(el);
    el.querySelector('input').onchange=e=>{chooseFile(el,e.target.files?.[0]);e.target.value=''};
    el.ondragover=e=>{e.preventDefault();el.classList.add('over')};
    el.ondragleave=e=>{if(!el.contains(e.relatedTarget))el.classList.remove('over')};
    el.ondrop=e=>{e.preventDefault();el.classList.remove('over');chooseFile(el,e.dataTransfer.files[0])};
  }
}


const fieldNames={
  name:'Product name',form:'Dosage form',category:'Category grouping',area:'Therapeutic area',
  composition:'Composition',photo:'Product photo',aid:'Visual aid',download:'Image download',
  enquiry:'WhatsApp enquiry',marketer:'Marketed by',related:'Related products',seo:'Custom search text'
};
function visibilityToggle(name,label,checked){
  return `<label class="switch visibility-toggle"><span>${esc(label)}</span>
    <input type="checkbox" name="${esc(name)}" aria-label="Show ${esc(label)}" role="switch" ${checked?'checked':''}>
    <i aria-hidden="true"></i></label>`;
}
function siteNotice(){
  const overrides=Object.entries({...fieldNames,mrp:'MRP',packSize:'Pack size',gst:'GST'}).filter(([key])=>db.site.visibility[key]===false).map(([,label])=>label);
  return overrides.length?`<div class="surface pricing-note"><b>Hidden across the website</b><p>${esc(overrides.join(", "))}</p>${can("visibility")?`<a href="#visibility">Review visibility ${ic("ArrowRight",15)}</a>`:""}</div>`:"";
}
function productVisibility(p){
  return `<details class="surface advanced reveal-settings" ${p.hidden&&Object.values(p.hidden).some(Boolean)?'open':''}>
    <summary>${ic('Eye',19)}Product visibility${ic('ChevronDown')}</summary>
    <p class="hint">Switch off any detail to hide it without deleting it. Text printed on images stays as uploaded.</p>
    <div class="visibility-list">${Object.entries(fieldNames).map(([k,title])=>visibilityToggle('public-'+k,title,!p.hidden?.[k])).join('')}</div>
    <p class="hint">Use Hidden under Product status to take the entire product off the website.</p>
  </details>`;
}
function collectVisibility(form,values){
  const hidden={};
  for(const k of Object.keys(fieldNames)){
    const key='public-'+k;
    hidden[k]=!form.elements.namedItem(key).checked;
    values.delete(key);
  }
  return hidden;
}

const retailKeys=['mrp','packSize','gst'];
function priceVisibility(key,chosen){
  return db.site.visibility[key]===false?'Off site-wide':chosen?'Visible':'Hidden';
}
function retailPanel(product){
  const details=product.retail||{};
  const rows=retailKeys.map(key=>{
    const isMRP=key==='mrp',isPack=key==='packSize';
    const label=isMRP?'MRP':isPack?'Pack size':'GST';
    const enabled=details.display?.[key]===true;
    const type=isPack?'type="text" maxlength="60"':`type="number" inputmode="decimal" step="0.01" min="0" max="${isMRP?'99999999.99':'100'}"`;
    const placeholder=isMRP?'Amount':isPack?'e.g. 10 × 10 tablets':'Rate';
    return `<div class="retail-row">
      <label for="price-${key}">${label}</label>
      <div class="unit-input">
        ${isMRP?'<span aria-hidden="true">₹</span>':''}
        <input name="${key}" id="price-${key}" ${type} value="${esc(details[key])}" placeholder="${placeholder}"
          ${isPack?'':`aria-label="${isMRP?'MRP in rupees':'GST rate in percent'}"`} ${enabled?'required':''}>
        ${key==='gst'?'<span aria-hidden="true">%</span>':''}
      </div>
      <label class="switch retail-visibility">
        <input name="show-${key}" aria-label="Show ${label} on website" role="switch" type="checkbox" ${enabled?'checked':''}>
        <i aria-hidden="true"></i><span>${priceVisibility(key,enabled)}</span>
      </label>
    </div>`;
  }).join('');
  return `<section class="surface block retail-editor">
    <div class="row spread"><h2>Pricing &amp; pack</h2><small>Optional</small></div>
    <p class="hint">Switch on the details you want to show on product cards and pages.</p>
    <div class="retail-fields">${rows}</div>
  </section>`;
}
function bindRetail(form){
  for(const key of retailKeys){
    const field=form.elements.namedItem(key),sw=form.elements.namedItem('show-'+key);
    sw.onchange=()=>{
      field.required=sw.checked;
      sw.parentNode.querySelector('span').textContent=priceVisibility(key,sw.checked);
      if(sw.checked&&!field.value)field.focus();
    };
    if(key==='mrp')field.onblur=()=>{
      if(field.value&&field.validity.valid)field.value=field.valueAsNumber.toFixed(2);
    };
  }
}
function collectRetail(form,values){
  const retail={display:{}};
  for(const key of retailKeys){
    retail[key]=String(values.get(key)||'').trim();
    retail.display[key]=form.elements.namedItem('show-'+key).checked;
    values.delete(key);values.delete('show-'+key);
  }
  return retail;
}

function productEditor(){
  const p=editing||{};
  const forms=[...new Set(db.products.map(v=>v.dosageForm))].sort();
  const select=(label,name,values,empty)=>field(label,name,p[name],{choices:[['',empty],...values]});
  const fields=field('Product name','brandName',p.brandName,{placeholder:'Enter the brand name',max:90})+
    field('Dosage form','dosageForm',p.dosageForm,{extra:'list="forms"',placeholder:'e.g. Tablet or Syrup',max:65})+
    select('Category','category',db.categories,'Select category')+select('Therapeutic area','area',db.areas,'Select area')+
    field('Composition','composition',p.composition,{rows:5,wide:true,max:3500,required:p.status!=='draft',placeholder:'Copy the ingredients and strengths from the approved product label.'});
  const seo=`<details class="surface advanced"><summary>${ic('Globe',19)}Search & product link${ic('ChevronDown')}</summary>
    <div class="fields">${field('Product link','path',p.path,{wide:true,extra:`pattern="[a-z0-9]+(?:\\x2d[a-z0-9]+)*" ${editing?'readonly':''}`,max:80,hint:editing?'The link stays the same when you edit a product.':'Generated from the product name. You can adjust it before saving.'})}
    ${field('Search title','seoTitle',p.seoTitle,{wide:true,required:false,placeholder:'Automatic from product name and form',max:100})}
    ${field('Search description','seoDescription',p.seoDescription,{wide:true,required:false,rows:3,placeholder:'Automatic from composition',max:240})}</div></details>`;
  const visibility=field('Product status','status',p.status||'visible',{wide:true,choices:[['visible','Visible on website'],['hidden','Hidden from website'],['draft','Draft']]});

  const showDetails=!editing||can('details'), showSeo=can('seo'), showMedia=can('media'), pub=can('publish'), pricing=can('pricing');
  const summary=editing&&!showDetails?`<div class="surface item-caption"><div class="preview">${thumbImage(p,!p.productImages?.length)}</div><div><h2>${esc(p.brandName)}</h2><p class="hint">${esc(p.dosageForm)} · ${esc(p.category)}</p></div></div>`:'';
  const linkField=!editing&&!showSeo?block('Product link',field('Link','path','',{wide:true,extra:'pattern="[a-z0-9]+(?:\\x2d[a-z0-9]+)*"',max:80,hint:'Generated from the product name.'})):'';
  const secondary=pub||showMedia;
  $('#body').innerHTML=`<form id="editor" class="editor productform ${secondary?'':'single-column'}">
    <div class="stack">${siteNotice()}${summary}${showDetails?block('Product details',fields):''}${pricing?retailPanel(p):''}${pub?productVisibility(p):''}${showSeo?seo:linkField}<datalist id="forms">${options(forms,'')}</datalist>
    ${editing&&can('trash')?`<div>${btn('trash:'+p.slug,'Trash2','Delete product','subtle remove')}</div>`:''}</div>
    ${secondary?`<div class="stack">
    ${pub?`<section class="surface block">${visibility}</section>`:''}
    ${showMedia?block('Images',uploadBox('photo','Product photo','photo')+uploadBox('aid','Visual aid','aid'),'Add a photo, a visual aid or both. A visual aid also adds the product to Visual Aids.'):''}
    </div>`:''}</form>`;
  const form=$('#editor'),f=form.elements;
  let customPath=false;
  if(!editing){
    f.brandName.oninput=()=>{if(!customPath)f.path.value=slugify(f.brandName.value)};
    f.path.oninput=()=>{customPath=Boolean(f.path.value)};
    f.path.onblur=()=>{f.path.value=slugify(f.path.value||f.brandName.value)};
  }
  if(showDetails){
    const syncRequired=()=>f.composition.required=pub?f.status.value==='visible'&&f.namedItem('public-composition').checked:p.status==='visible'&&!p.hidden?.composition;
    if(pub)f.status.onchange=f.namedItem('public-composition').onchange=syncRequired;
    syncRequired();
  }
  if(pricing)bindRetail(form);
  if(showSeo){
    if(!showDetails&&!pricing&&!pub)$('.advanced').open=true;
    f.path.oninvalid=()=>$('.advanced').open=true;
  }
  bindForm();
}
let searchRow;
function searchEditor(){
  const row=searchRow, page=row.group==='pages', home=row.key==='home', canChangeImage=page||can('media');
  const kinds=[['pages','Website pages'],['products','Products'],['aids','Visual aids']];
  const tabs=kinds.map(([group,label])=>{
    const entries=db.search.rows.filter(r=>r.group===group);
    if(!entries.length)return '';
    return `<a href="#seo/${esc(entries[0].key)}" ${group===row.group?'aria-current="page"':''}>${label}<small>${entries.length}</small></a>`;
  }).join('');
  const pageOptions=db.search.rows.filter(r=>r.group===row.group).map(r=>[r.key,r.label+(r.status&&r.status!=='visible'?' · '+r.status:'')]);
  const url=new URL(row.path,'https://www.macronhealthcare.com');
  const title=page||row.customTitle?row.title:'', description=page||row.customDescription?row.description:'';
  const textField=(name,label,text,automatic,limit,rows=0)=>{
    const attrs=`name="${name}" id="meta-${name}" maxlength="${limit}" ${page?'required':''}
      aria-describedby="count-${name}" placeholder="${esc(automatic)}"`;
    return `<div class="field wide"><label for="meta-${name}">${label}</label>
      ${rows?`<textarea ${attrs} rows="${rows}">${esc(text)}</textarea>`:`<input ${attrs} value="${esc(text)}">`}
      <small class="length-guide" id="count-${name}"></small></div>`;
  };
  const preview=`<aside class="seo-preview surface">
    <h2>Google search preview</h2>
    <div class="serp">
      <div class="serp-source"><img src="/favicon-48x48.png" alt="" width="30" height="30">
        <div><p id="result-site"></p><small>${esc(url.origin+url.pathname.split('/').filter(Boolean).map(part=>'  ›  '+part).join(''))}</small></div></div>
      <p id="result-title"></p><p id="result-copy"></p>
    </div>
    <p class="hint">Google can change the text for each search and shorten it on smaller screens.</p>
    <h2>Social sharing preview</h2>
    <div class="link-card">
      <img id="result-image" alt="Sharing image" width="600" height="315">
      <div><small>macronhealthcare.com</small><p id="share-title"></p><p id="share-copy"></p></div>
    </div>
    <p class="hint">WhatsApp, LinkedIn and Facebook may crop images differently.</p>
  </aside>`;
  $('#body').innerHTML=`<div class="seo-bar surface">
    <div class="seo-tabs">${tabs}</div>
    <label class="field"><select aria-label="Choose ${page?'a page':row.group==='products'?'a product':'a visual aid'}" id="seo-target">
      ${options(pageOptions,row.key)}</select></label></div>
    <div class="seo-layout">
      <form id="editor" class="stack">
        ${row.suppressed||row.status&&row.status!=='visible'?'<p class="seo-caution">Visibility settings limit what visitors can see. Saving search text will not publish hidden content.</p>':''}
        ${block('Search appearance',
          (home?field('Website name','siteName',db.search.name,{max:70,wide:true,hint:'Used for search and sharing across the website.'}):'')+
          textField('title','SEO title',title,row.defaultTitle,100,2)+
          textField('description','Meta description',description,row.defaultDescription||'',240,4)+
          (!page?`<button type="button" class="btn subtle wide" id="auto-search">${ic('RotateCcw',16)}Use automatic text</button>`:''),
          !page?'Leave a field blank to use the product details automatically.':'')}
        ${canChangeImage?block('Social sharing image',uploadBox('shareImage','Sharing image','image'),
          'Use a 1200 × 630 image for a wide preview. Leave it empty to use the default image.','sharing-upload'):''}
        <div class="row end"><button type="button" id="reset-search" class="btn light">Reset edits</button>
          <button type="submit" class="btn primary">${ic('Check')}Save changes</button></div>
      </form>${preview}
    </div>`;
  const target=$('#seo-target');
  target.onchange=()=>{const to=target.value;target.value=row.key;go('seo/'+to)};
  const form=$('#editor'), fields=form.elements;
  function refresh(){
    const title=fields.namedItem('title').value.trim()||row.defaultTitle;
    const description=fields.namedItem('description').value.trim()||row.defaultDescription||'';
    $('#result-site').textContent=fields.namedItem('siteName')?.value.trim()||db.search.name;
    $('#result-title').textContent=$('#share-title').textContent=title;
    $('#result-copy').textContent=$('#share-copy').textContent=description;
    for(const [key,value,guide] of [['title',title,page?60:52],['description',description,page?160:row.group==='aids'?125:105]]){
      const count=$('#count-'+key),length=Array.from(value).length;
      const auto=!page&&!fields.namedItem(key).value.trim();
      count.textContent=(auto?'Automatic · ':'')+length+' characters'+(length>guide?' · May be shortened in search':'');
      count.classList.toggle('long',length>guide);
    }
  }
  if(!page)$('#auto-search').onclick=()=>{
    fields.namedItem('description').value=fields.namedItem('title').value='';
    dirtyState();refresh();
  };
  $('#reset-search').onclick=()=>{if(!dirty)return;go('seo/'+row.key)};
  bindForm();
  if(!canChangeImage)$('#result-image').src=(row.image||row.defaultImage).src;
  const titleField=fields.namedItem('title');
  titleField.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
  form.addEventListener('input',()=>{
    if(titleField.value.includes('\n'))titleField.value=titleField.value.replace(/\n+/g,' ');
    refresh();
  });
  refresh();
}
async function saveSearch(form){
  const row=searchRow,fields=form.elements;
  await persist(async()=>{
    const value={title:fields.namedItem('title').value.trim(),description:fields.namedItem('description').value.trim()};
    if(row.key==='home')value.name=fields.namedItem('siteName').value.trim();
    if(stash.has('shareImage')){
      const file=stash.get('shareImage');
      value.image=file?(await uploadFile(file,'image',row.group==='pages'?'seo-page':'seo-item')).src:'';
    }
    return {op:'search',key:row.key,value};
  },()=>{
    const y=scrollY;draw();window.scrollTo(0,y);notice('Search and sharing settings saved.');
  });
}

function mapPanel(sw,home) {
  const switches=`<div class="map-options">
    ${sw(home?'showPresence':'showCompanyMap',home?'Show on homepage':'Show in company banner')}
    ${sw('showStates','State and territory names')}${sw('showPoints','Location markers')}
  </div>`;
  const sample=`<div class="map-sample">
    ${home?'<p id="preview-title"></p>':''}
    <div class="map-graphic">
      <img src="/company/india-dotted-small.svg" width="680" height="456" alt="Preview of the India map">
      <svg viewBox="0 0 680 456" aria-hidden="true"></svg>
      <div class="map-legend"></div>
    </div>
    <span class="map-off">Hidden on the website</span>
  </div>`;
  return home?sample+switches:`<div class="wide map-settings">${switches}${sample}</div>`;
}

function coveragePanel(){
  return `<div class="wide coverage">
    <div class="state-add">
      <label class="field"><span>State or union territory</span><select id="new-state" aria-label="State or union territory"></select></label>
      <button class="btn primary" type="button" id="add-state">${ic('Plus',16)}Add state</button>
    </div>
    <div id="states" role="group" aria-label="Selected states and territories"></div>
    <div id="district-editor">
      <div class="district-heading">
        <h3 id="active-state"></h3>
        <button type="button" id="remove-state">${ic('Trash2',16)}Remove state</button>
      </div>
      <label class="field"><input id="district-search" type="search" aria-label="Search districts" placeholder="Search districts" autocomplete="off"></label>
      <div class="district-tools">
        <span id="district-count" aria-live="polite"></span>
        <button type="button" id="select-districts">Select all</button>
        <button type="button" id="clear-districts">Clear</button>
      </div>
      <div id="districts" role="group" aria-labelledby="active-state"></div>
      <p class="hint" id="no-districts" hidden>No matching districts</p>
    </div>
    <p class="hint" id="no-states" hidden>Add a state to highlight it on the map, then choose its districts.</p>
    <small>Approximate locations from <a href="https://bharatlas.com/view/lgd_districts" target="_blank" rel="noopener">LGD via Bharatlas</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></small>
  </div>`;
}

let activeState;
function bindCoverage(renderMap){
  const rows=sectionData.coverage, select=$('#new-state'), search=$('#district-search');
  const region=id=>db.mapRegions.find(r=>r.id===id);
  const choices=$('#states'), list=$('#districts');
  let current=rows.find(row=>row.state===activeState)||rows[0];
  const count=()=>{
    const n=current.districts.length;
    $('#district-count').textContent=n+' of '+region(current.state).districts.length+' selected';
    choices.querySelector('[aria-pressed="true"] small').textContent=n;
  };
  function filter(){
    const request=clean(search.value);
    let matched=0;
    for(const label of list.children){
      label.hidden=!clean(label.textContent).includes(request);
      if(!label.hidden)matched++;
    }
    $('#no-districts').hidden=matched!==0;
    $('#select-districts').textContent=request?'Select results':'Select all';
    $('#clear-districts').title=request?'Clear matching districts':'Clear all districts in this state';
    $('#select-districts').disabled=$('#clear-districts').disabled=!matched;
    list.scrollTop=0;
  }
  function showDistricts(){
    $('#district-editor').hidden=!current;
    $('#no-states').hidden=!!current;
    activeState=current?.state;
    if(!current)return;
    const active=region(current.state);
    $('#active-state').textContent=active.name;
    search.value='';
    list.innerHTML=active.districts.map(d=>`<label>
      <input type="checkbox" value="${esc(d.id)}" ${current.districts.includes(d.id)?'checked':''}>
      <span>${esc(d.name)}</span></label>`).join('');
    count();filter();
  }
  function drawStates(){
    const available=db.mapRegions.filter(r=>!rows.some(row=>row.state===r.id));
    select.innerHTML=options([['',available.length?'Choose a state':'All states added'],...available.map(r=>[r.id,r.name])],'');
    select.disabled=!available.length;
    $('#add-state').disabled=true;
    choices.innerHTML=rows.map(row=>`<button type="button" aria-pressed="${row===current}" data-state="${esc(row.state)}">
      ${esc(region(row.state).name)} <small>${row.districts.length}</small></button>`).join('');
    showDistricts();
    const selected=choices.querySelector('[aria-pressed="true"]');
    if(selected)choices.scrollTop=Math.max(0,selected.offsetTop+selected.offsetHeight-choices.clientHeight+5);
  }
  select.onchange=()=>{$('#add-state').disabled=!select.value};
  $('#add-state').onclick=()=>{
    if(!select.value)return;
    current={state:select.value,districts:[]};
    rows.push(current);
    drawStates();dirtyState();renderMap();
    choices.lastElementChild.focus({preventScroll:true});
  };
  choices.onclick=e=>{
    const chip=e.target.closest('[data-state]');
    if(!chip)return;
    current=rows.find(row=>row.state===chip.dataset.state);
    for(const button of choices.children)button.setAttribute('aria-pressed',String(button===chip));
    showDistricts();
  };
  $('#remove-state').onclick=async()=>{
    if(!current)return;
    if(current.districts.length&&!await ask('Remove '+region(current.state).name+'?',
      'Saving will remove this state and all its location markers from both maps.','Remove state',true))return;
    const i=rows.indexOf(current);
    rows.splice(i,1);
    current=rows[i]||rows[i-1];
    drawStates();dirtyState();renderMap();
    (choices.querySelector('[aria-pressed="true"]')||select).focus({preventScroll:true});
  };
  search.oninput=filter;
  search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
  function update(){
    current.districts=[...list.querySelectorAll('input:checked')].map(input=>input.value);
    dirtyState();count();renderMap();
  }
  function setVisible(checked){
    for(const input of list.querySelectorAll('label:not([hidden]) input'))input.checked=checked;
    update();
  }
  list.onchange=update;
  $('#select-districts').onclick=()=>setVisible(true);
  $('#clear-districts').onclick=()=>setVisible(false);
  drawStates();
}

function bindMap(home){
  const fields=$('#editor').elements;
  function paint(){
    const {labels,list,shape,points}=db.mapPreview||presenceLayout(db.mapRegions,
      home?sectionData.coverage:db.site.presence.coverage);
    const names=fields.showStates.checked?labels:[];
    const radius=points.length>150?2.5:points.length>60?3.4:4.25;
    $('.map-graphic svg').innerHTML=`<defs>
      <pattern id="active-dots" width="5.65" height="10" patternUnits="userSpaceOnUse" patternTransform="scale(4)">
        <rect width="5.65" height="10" fill="#104453"/>
        <g fill="#53f1d8"><circle cx="2.825" cy="2.5" r="1.62"/><circle cy="7.5" r="1.62"/><circle cx="5.65" cy="7.5" r="1.62"/></g>
      </pattern>
      <g id="map-pin">
        <circle r="${radius*1.6}" fill="#01264b" fill-opacity=".38"/>
        <circle r="${radius}" fill="#ffdb77" stroke="#704821" stroke-width="1.1"/>
        <circle r="${radius*.58}" fill="#fffae9"/>
      </g>
    </defs>
    ${shape?`<path d="${esc(shape)}" transform="scale(.25)" fill="url(#active-dots)"/>`:''}
    <g class="state-names">${list?'':names.map(({name,line,x,y})=>
      `<path d="${esc(line)}"/><text x="${x}" y="${y}" dy=".32em" text-anchor="${x<340?'end':'start'}">${esc(name)}</text>`).join('')}</g>
    <g class="state-points">${fields.showPoints.checked?points.map(([x,y])=>
      `<use href="#map-pin" x="${x}" y="${y}"/>`).join(''):''}</g>`;
    $('.map-legend').textContent=list?names.map(r=>r.name).join('  ·  '):'';
  }
  function preview(){
    $('.map-sample').classList.toggle('off',!fields[home?'showPresence':'showCompanyMap'].checked);
    if(home){
      const words=fields.heading.value.replace(/\.+(?=\s|$)/g,'').trim().split(/\s+/);
      const last=document.createElement('em');
      last.textContent=words.pop();
      $('#preview-title').replaceChildren(words.join(' ')+(words.length?' ':''),last);
    }
  }
  $('#editor').addEventListener('input',e=>{
    if(e.target.name==='showStates'||e.target.name==='showPoints')paint();
    if(e.target.name)preview();
  });
  if(home)bindCoverage(paint);
  paint();preview();
}
function categoryPanel(label,i){
  const items=db.categoryPhotos[i], selected=sectionData['product'+i];
  const options=[['',items.length?'Automatic · '+items[0].name:'Automatic · Standard illustration'],
    ...items.map(p=>[p.slug,p.name])];
  if(selected&&!items.some(p=>p.slug===selected))options.push([selected,'Unavailable · using automatic photo']);
  const picker=field(label+' product','product'+i,selected,{choices:options,required:false});
  return `<div class="category-option">${uploadBox('image'+i,label,'image')}${picker}</div>`;
}
function paintCategory(el){
  const i=Number(el.dataset.field.slice(-1)),picker=$('#editor').elements['product'+i];
  const items=db.categoryPhotos[i],product=items.find(p=>p.slug===picker.value)||items[0];
  const auto=el.dataset.src.startsWith('/care/')&&!stash.has(el.dataset.field);
  picker.disabled=!auto;
  if(auto&&product){
    const image=el.querySelector('.drop img');
    image.src=product.src;
    image.alt=product.name;
  }
  if(!auto&&!stash.has(el.dataset.field)){
    el.querySelector('.mfoot').insertAdjacentHTML('beforeend',btn('auto:'+el.dataset.field,'RotateCcw','Use product','subtle'));
  }
}
function paintBrand(src){
  for(const img of $$('.theme-logos img')){
    img.src=src;
    img.classList.toggle('custom',src!=='/care/macron-blue.svg');
  }
}
function settings(){
  const v=sectionData,key=sectionKey;
  const f=(name,label,opts={})=>field(label,name,v[name],opts);
  const copy=(name,label,rows=3,opts={})=>f(name,label,{rows,wide:true,...opts});
  const choice=(name,label,choices,opts={})=>f(name,label,{choices,...opts});
  const full=(name,label,opts={})=>f(name,label,{wide:true,...opts});
  const sw=(name,label)=>`<label class="switch wide"><span>${esc(label)}</span><input name="${name}" type="checkbox" ${v[name]?'checked':''}><i></i></label>`;
  const img=(name,label,kind='image')=>uploadBox(name,label,kind);
  const timing=label=>f('seconds',label,{type:'number',extra:'min="1" step="0.1" max="60"'});
  const pic=(n,l,a)=>img(n,l)+full(a,'Image description');
  const hero=()=>copy('headline','Headline',2)+copy('intro','Introduction',2);
  let html='';
  if(key==='visibility'){
    html='<p class="hint">Choose what visitors see. Switching a section off keeps its content saved.</p>'+
      Object.entries(db.visibilityGroups).map(([group,items],i)=>{
        const rows=Object.entries(items).map(([name,label])=>visibilityToggle(name,label,v[name])).join('');
        return `<details class="surface advanced reveal-settings global-settings" ${i===1?'open':''}><summary>${ic(['House','Package','Building2','Menu','Phone','PanelsTopLeft'][i],19)}${esc(group)}<small></small>${ic('ChevronDown')}</summary>
          ${i===1?'<p class="hint">These switches apply to all products. When a switch is on, each product follows its own visibility settings.</p>':i===3?'<p class="hint">Hiding a menu link leaves the page available at its original address.</p>':''}
          <div class="visibility-list">${rows}</div></details>`;
      }).join('');
  }else if(key==='hero'){
    const featured=Object.keys(v).filter(s=>/^featured/.test(s));
    const available=db.products.filter(p=>p.status==='visible').sort((a,b)=>a.brandName.localeCompare(b.brandName));
    const picks=featured.map((k,i)=>choice(k,['First product','Second product','Third product'][i],[
      ['','No product'],...available.map(p=>[p.slug,sorted(p)]),...((v[k]&&!available.find(p=>p.slug===v[k]))?[[v[k],(lookup(v[k])?.brandName||v[k])+' (hidden)']]:[])
    ],{required:false,wide:true})).join('');
    const originals=['heptamac','lycron-cap','macron-oil-60-ml'].every(slug=>lookup(slug)?.status==='visible');
    html=block('Opening banner',hero()+f('cta','Button text')+choice('link','Button destination',[['/about','About us'],['/product-portfolio','All products'],['/doctor-presentation','Visual aids'],['/#portfolio','Product categories'],['/#about-us','Homepage About Us'],['/#our-presence','Our Presence'],['/#patients-and-doctors','Patients and doctors'],['/company-info','Company Information'],['/contact','Contact Us']])+pic('image','Banner image','alt'))+
      block('Featured Brands',sw('showBrands','Show featured brands below the banner')+
      `<div class="fields wide" id="carousel-options">${choice('mode','Display style',[['models','3D models'],['photos','Product photos']])}
      <p class="hint wide" id="models-info">${originals?'The 3D carousel uses the original Hepta-Mac, Lycron and Macron Oil models. Select Product photos to feature different products.':'One of the original 3D products is hidden. Available product photos will be used instead.'}</p>
      <div class="fields wide" id="photo-picks">${picks}</div>
      ${f('brandTitle','Section heading')+f('view','Product portfolio button text')}</div>`)+
      block('Search appearance',full('title','Page title')+copy('description','Search description'));
  }else if(key==='home'){
    html=block('About Us preview',sw('showAbout','Show About Us on homepage')+full('aboutTitle','Heading')+copy('aboutCopy','Introduction')+full('aboutLink','Button text')+pic('aboutImage','About image','aboutAlt'))+
      block('Patients and doctors',sw('showCare','Show Patients and doctors on homepage')+full('careTitle','Heading')+copy('careCopy','Introduction')+
      ['One','Two','Three'].map((n,i)=>full('care'+n,'Point '+(i+1))+copy('care'+n+'Text','Description',2)).join('')+pic('careImage','Section image','careAlt'));
  }else if(key==='presence'){
    html=block('Our Presence',full('heading','Section heading',{max:60})+mapPanel(sw,true),
      'Homepage preview and display settings.','presence-preview')+
      block('States and districts',coveragePanel(),
        'Save to update both maps. Visitors see state names and dots. District names stay here.','presence-choices');
  }else if(key==='categories'){
    html=block('Product Portfolio',f('heading','Heading')+f('link','Button text'))+
      block('Category photos',db.categories.map(categoryPanel).join(''),
        'Select a visible product for each card or upload a custom image. If a product becomes unavailable, its card uses the automatic photo.','paired');
  }else if(key==='about'){
    html=block('About us banner',hero()+pic('image','Banner image','alt'))+
      block('Our story',full('historyTitle','Heading')+copy('history','Story',5))+
      block('Leadership',f('director','Name')+f('role','Position')+img('portrait','Portrait')+
        full('messageTitle','Message heading',{max:90})+
        copy('directorMessage','Director’s message',8,{max:3000,hint:'Separate paragraphs with a blank line. Quotation marks are added on the page.'})+
        view('/about#leadership','View leadership','subtle'))+
      block('Search appearance',copy('description','About Us search description'));
  }else if(key==='principles'){
    html=block('About us carousel',f('title','Heading')+timing('Seconds per slide'))+['mission','vision','values'].map(n=>
      block('Our '+n,copy(n,'Text')+pic(n+'Image','Image',n+'Alt'))).join('');
  }else if(key==='company'){
    html=block('Phone and email',f('phone','Phone number',{type:'tel'})+f('email','Email address',{type:'email'})+full('whatsapp','WhatsApp number',{type:'tel',hint:'Include the country code for both phone numbers.'})+sw('showWhatsApp','Show the floating WhatsApp button'))+
      block('Company details',f('name','Company name')+f('tagline','Tagline')+f('year','Established in',{extra:'pattern="[0-9]{4}"'})+
        f('gstin','GSTIN',{hint:'Used in search metadata when enabled. It is not a public information card.'}))+
      block('Contact Us',copy('intro','Introduction',2))+
      block('Operational depot',full('city2','Depot city')+copy('address2','Depot address')+
        view('/contact#jaipur','View Jaipur map','subtle'),'Shown first on Contact Us and Company Information. The embedded map uses the Jaipur pin.')+
      block('Registered office',full('city1','Registered office city')+copy('address1','Registered office address'),
        'Shown below the operational depot, without a map.');
  }else if(key==='profile'){
    html=block('Company Information',copy('intro','Banner introduction')+
      f('portfolioLink','Portfolio button text',{max:90})+f('storyLink','Story link text',{max:90})+
      f('channelsTitle','Contact heading',{max:90})+f('locationsTitle','Locations heading',{max:90}),
      'The company name, year and addresses come from Contact details. The director’s name and photo come from Leadership.')+
      block('Banner map',mapPanel(sw,false),'These switches affect only the company banner. Locations are shared with Our Presence on the homepage.');
  }else if(key==='brand'){
    html=block('Website logo',img('logo','Logo','logo')+
      '<div class="theme-logos wide"><figure><img alt="Light logo preview"><figcaption>Light mode</figcaption></figure><figure><img alt="Dark logo preview"><figcaption>Dark mode</figcaption></figure></div>',
      'The original logo adapts to light and dark modes. Custom uploads use a white background for contrast.')+
      block('Website colours',['blue','teal','footer'].map((n,i)=>f(n,['Primary blue','Accent','Footer'][i],{type:'color'})).join(''),'','paints')+
      block('Menu and footer labels',f('home','Home')+f('about','About us')+f('products','Products')+f('visual','Visual aids')+f('company','Company heading')+f('resources','Resources heading'))+
      block('Footer links',f('leadership','Leadership')+f('info','Company information')+f('contact','Contact')+f('privacy','Privacy policy')+f('terms','Terms and conditions')+f('cookies','Cookie policy'));
  }else if(key==='catalogue'){
    html=block('Product portfolio',full('portfolioTitle','Heading')+img('image','Portfolio banner')+copy('portfolioText','Search description'))+
      block('Visual aids',full('visualTitle','Heading')+copy('visualIntro','Introduction',2)+copy('visualText','Search description')+view('/doctor-presentation','View Visual Aids','subtle'));
  }else if(key==='documents'){
    html=block('Product card',full('cardLabel','Link text')+img('card','Product card','pdf'))+
      block('MRP list',full('mrpLabel','Link text')+img('mrp','MRP list','pdf'));
  }else{
    html=block(groups.privacy.find(g=>g[0]===key)[1],Object.keys(v).map(k=>copy(k,k,4,{max:4500,hint:v[k].includes('{email}')?'The {email} tag uses the current contact address.':v[k].includes('{cookie policy}')?'The {cookie policy} tag links to your Cookie Policy.':''})).join(''));
  }
  $('#body').innerHTML=`<form id="editor" class="stack settings">${html}<div class="row spread">${btn('default','RotateCcw','Restore original fields','subtle')}<button class="btn primary">${ic('Check')}Save changes</button></div></form>`;
  bindForm();
  if(key==='presence'||key==='profile')bindMap(key==='presence');
  if(key==='categories'){
    for(const el of $$('.category-option .media')){
      el.closest('.category-option').querySelector('select').onchange=()=>paintMedia(el);
    }
  }
  if(key==='visibility'){
    for(const group of document.querySelectorAll('.global-settings')){
      const count=()=>{group.querySelector('summary small').textContent=group.querySelectorAll('input:checked').length+' of '+group.querySelectorAll('input').length+' on'};
      group.onchange=count;count();
    }
  }
  if(key==='hero'){
    const fields=$('#editor').elements;
    const show=()=>{
      $('#carousel-options').hidden=!fields.showBrands.checked;
      const photos=fields.mode.value==='photos';
      $('#models-info').hidden=photos;$('#photo-picks').hidden=!photos;
    };
    fields.mode.onchange=fields.showBrands.onchange=show;show();
  }
}
function historyPage(){
  const date=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
  $('#body').innerHTML=`<section class="surface revisions"><h2>Recent changes</h2><p class="hint">Restore the entire website to the moment before a change. Your current version is saved in this list.</p>
    ${db.history.length?db.history.map(log=>`<div class="revision"><div class="seal">${ic('History',20)}</div><div><b>${esc(log.label)}</b><span>${date.format(new Date(log.time))}</span></div>${btn('revert:'+log.key,'RotateCcw','Restore','light compact')}</div>`).join(''):`<div class="empty">${ic('Clock3',35)}<h2>No changes yet</h2><p>Your edits will appear here when you save.</p></div>`}</section>`;
}


function resetFilters(tab='all'){
  Object.assign(filters,{tab,text:'',category:'',page:1,sort:'name'});
}
function showProducts(){
  history.replaceState(null,'','#products');draw();
}
function saving(value){
  busy=value;
  const form=$('#editor');
  if(form)form.inert=value;
  if($('#save')){
    const button=$('#save');
    button.disabled=value;
    if(value){button.dataset.original=button.innerHTML;button.innerHTML='Saving…'}
    else if(button.dataset.original)button.innerHTML=button.dataset.original;
  }
}
async function persist(command,onSuccess){
  if(busy)return;
  saving(true);
  try{
    const data=await command();
    db=await call('save',{version:db.version,...data});
    if('BroadcastChannel' in window){
      try{
        const channel=new BroadcastChannel('macron-content');
        channel.postMessage({version:db.version});channel.close();
      }catch{}
    }
    dirtyState(false);onSuccess(data);
  }catch(e){
    if(e.status===401)login('Sign in again to continue.');
    else notice(e.message,true);
  }finally{saving(false)}
}
async function uploadFile(file,kind,name){
  const url='upload?kind='+kind+'&name='+encodeURIComponent(name);
  const chunk=3*1024*1024;
  if(file.size<=chunk||location.hostname==='127.0.0.1'&&!document.documentElement.hasAttribute('data-cloud'))return call(url,null,file);
  const batch=crypto.randomUUID(),count=Math.ceil(file.size/chunk);
  let response;
  for(let part=0;part<count;part++){
    response=await call(url+'&batch='+batch+'&part='+part+'&count='+count,null,file.slice(part*chunk,(part+1)*chunk));
  }
  return response;
}
async function save(event){
  event.preventDefault();
  const form=event.currentTarget,fields=form.elements,values=new FormData(form);
  if(searchRow)return saveSearch(form);
  const key=sectionKey,id=editing?.slug||'';
  if(!key&&can('publish')&&can('media')&&fields.status.value==='visible'&&fields.namedItem('public-photo').checked&&!$$('.media').some(m=>stash.has(m.dataset.field)?stash.get(m.dataset.field):m.dataset.src)){
    notice('Add a product photo or visual aid, or save as a draft.',true);return;
  }
  await persist(async()=>{
    const value={};
    if(key){
      for(const [k,before] of Object.entries(sectionData)){
        const control=fields.namedItem(k);
        if(!control){value[k]=before;continue}
        value[k]=typeof before==='boolean'?control.checked:typeof before==='number'?Number(control.value):values.get(k)??before;
      }
    }else{
      if(can('publish'))value.hidden=collectVisibility(form,values);
      else value.status=editing?.status||'draft';
      if(can('pricing'))value.retail=collectRetail(form,values);
      if(!can('media')){
        value.photo=editing?.productImages?.[0]?.src||'';
        value.aid=editing?.visualAidImage||'';
      }
      for(const [k,v] of values)if(typeof v==='string')value[k]=v.trim();
      if(editing){
        value.path=editing.path;
        if(!can('details'))for(const k of ['brandName','dosageForm','composition','category','area'])value[k]=editing[k];
      }
    }
    for(const m of $$('.media')){
      const {field,kind,src}=m.dataset;
      value[field]=src;
      if(stash.has(field)){
        const file=stash.get(field);
        if(!file){value[field]='';continue}
        const name=key?slugify(key+'-'+field):value.path+(field==='aid'?'-visual-aid':'');
        const uploaded=await uploadFile(file,kind,name);
        value[field]=uploaded.src;
      }
    }
    return key?{op:'section',key,value}:{op:'product',id,value};
  },data=>{
    if(key){
      const y=scrollY;draw();window.scrollTo(0,y);notice('Changes saved to the website.');
    }else{
      resetFilters(data.value.status==='visible'?'all':data.value.status);filters.sort='new';showProducts();
      notice(data.value.brandName+(data.value.status==='draft'?' saved as a draft.':data.value.status==='hidden'?' saved and hidden.':id?' updated.':' added.'));
    }
  });
}
async function runAction(code,el){
  if(busy||!db)return;
  const [action,id]=code.split(':');
  if(action==='menu'){document.body.classList.add('rail-open');$('#rail nav a').focus();return}
  if(action==='close-menu'){document.body.classList.remove('rail-open');return}
  if(action==='products')return go('products');
  if(action==='logout'){
    if(dirty&&!await ask('Sign out?','Unsaved edits will be lost.','Sign out',true))return;
    await call('logout',{});clearFiles();document.body.classList.remove('rail-open');history.replaceState(null,'',basePath);login();return;
  }
  if(action==='tab'){resetFilters(id);catalogue();return}
  if(action==='reset'){resetFilters(filters.tab);catalogue();return}
  if(action==='next'||action==='prev'){
    filters.page+=action==='next'?1:-1;list();window.scrollTo(0,0);return;
  }
  if(action==='pick'){$('#upload-'+id).click();return}
  if(action==='auto'&&sectionKey==='categories'){
    const media=el.closest('.media');
    media.dataset.src=db.original.categories[id];
    paintMedia(media);dirtyState();return;
  }
  if(action==='undo'||action==='remove'){
    release(id);
    if(action==='remove')stash.set(id,null);
    else stash.delete(id);
    paintMedia(el.closest('.media'));dirtyState();return;
  }
  if(action==='default'){
    if(!await ask('Restore original fields?','This section will return to its starting text and files. Review the result before saving.','Restore fields'))return;
    clearFiles();sectionData=structuredClone(db.original[sectionKey]);settings();$('#editor').onsubmit=save;dirtyState();scrollTo(0,0);return;
  }
  if(action==='hidden'||action==='visible'){
    const p=lookup(id);
    if(!p)return;
    const hiding=action==='hidden';
    if(!await ask((hiding?'Hide ':'Show ')+p.brandName+'?',hiding?'The product will disappear from the portfolio and Visual Aids. You can show it again at any time.':'This product will be visible on the website.',hiding?'Hide product':'Show product'))return;
    await persist(()=>({op:action,id}),()=>{list();notice(p.brandName+(hiding?' is now hidden.':' is now visible.'))});
    return;
  }
  if(action==='trash'||action==='restore'){
    const p=lookup(id),deleting=action==='trash';
    if(!p)return;
    if(deleting&&!await ask('Delete '+p.brandName+'?','This removes the product from the website and Visual Aids. You can restore it from Trash.','Move to Trash',true))return;
    const fromEditor=!!editing;
    await persist(()=>({op:action,id}),()=>{
      if(fromEditor&&deleting)showProducts();
      else if($('#results')){
        if(!deleting){resetFilters();filters.sort='new';catalogue()}
        else list();
      }
      notice(deleting?p.brandName+' moved to Trash.':p.brandName+' restored.',false,deleting?id:'');
    });
    return;
  }
  if(action==='revert'){
    const rev=db.history.find(v=>v.key===id);
    if(!rev||!await ask('Restore this version?',`All products, images and settings will return to the version before “${rev.label}”. You can undo this in Change history.`,'Restore version'))return;
    await persist(()=>({op:'revert',key:id}),()=>{resetFilters();draw();notice('Previous version restored.')});
  }
}
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="#"]');
  if(link&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
    e.preventDefault();go(link.hash.slice(1));return;
  }
  const button=e.target.closest('[data-do]');
  if(button)runAction(button.dataset.do,button).catch(err=>notice(err.message,true));
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!modal.open)document.body.classList.remove('rail-open');
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'&&$('#editor')&&!modal.open){
    event.preventDefault();if(!busy)$('#editor').requestSubmit();
  }
});
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
window.addEventListener('popstate',async()=>{
  if(!db||db.changeRequired)return;
  if(busy||dirty&&!(await ask('Discard unsaved changes?','Your last saved version will stay on the website.','Discard changes',true))){
    history.pushState(null,'','#'+route+(searchRow?'/'+searchRow.key:editing?'/'+editing.slug:''));return;
  }
  draw();
});

let checking=false;
let checkedAt=0;
// Every admin operation validates the session on the server. Coalesce focus
// and visibility events, and avoid reading private storage every 15 seconds.
async function checkSession(){
  if(!db||document.hidden||busy||checking||!navigator.onLine||Date.now()-checkedAt<60000)return;
  checkedAt=Date.now();
  const current=db.me;checking=true;
  try{
    const result=await call('session');
    if(db?.me===current&&(result.id!==current.id||result.revision!==current.revision))location.reload();
  }catch(e){
    if(e.status===401&&db?.me===current)login('Your session has ended. Please sign in again.');
  }finally{checking=false}
}
setInterval(checkSession,300000);
document.addEventListener('visibilitychange',checkSession);
window.addEventListener('pageshow',checkSession);
window.addEventListener('focus',checkSession);
(async function start(){
  let ticket='';
  if(/^#setup=[A-Za-z0-9_-]{43}$/.test(location.hash)){
    ticket=location.hash.slice(7);history.replaceState(null,'',basePath);
    sessionStorage.setItem('macron.setup',ticket);
  }else{
    ticket=sessionStorage.getItem('macron.setup')||'';
    if(location.hash.startsWith('#access='))history.replaceState(null,'',basePath);
  }
  try{
    db=await call('site');openAccount();
  }catch(e){
    if(e.status!==401){login(e.message);return}
    if(ticket){
      try{
        const result=await call('setup-check',{ticket});
        if(result.valid){login('','',ticket);return}
      }catch{
        login('We couldn’t verify your setup link. Reload this page to try again.');
        return;
      }
      sessionStorage.removeItem('macron.setup');
      login('This setup link has expired or has already been used. If you created your account, sign in below.');
      return;
    }
    login();
  }
})();
