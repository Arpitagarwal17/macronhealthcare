'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sharp = require('sharp');
const defaults=require('../content/defaults.json');
const {prepareSite}=require('../lib/siteSettings.cjs');
const mapRegions=require('../data/indiaPresence.json');
const search=require('../lib/search.cjs');
const categoryPicks=require('../data/homeCategoryPicks.json');
const visibilityGroups=require('./visibility.json');
const root = process.cwd();
function createStore(options={}){
const dir = path.resolve(options.dir || process.env.MACRON_DATA_DIR || path.join(root,'private'));
const saved=path.join(dir,'website.json');
const historyDir=path.join(dir,'history');
const uploads=path.join(dir,'uploads');
if(!options.cloud)for(const folder of [dir,historyDir,uploads])fs.mkdirSync(folder,{recursive:true,mode:0o700});

function get(){
  const data=options.website?structuredClone(options.website):fs.existsSync(saved)?JSON.parse(fs.readFileSync(saved,'utf8')):structuredClone(defaults);
  prepareSite(data.site,defaults.site);
  return data;
}
const rules=new Map(fs.readFileSync(path.join(root,'public','_redirects'),'utf8').trim().split(/\r?\n/).filter(line=>line.startsWith('/')).map(l=>l.split(/\s+/).slice(0,2)));
function check(ok,message='Please check the fields and try again.',status=400){
  if(!ok)throw Object.assign(new Error(message),{status});
}
function text(v,max=160,required=true){
  check(typeof v==='string' && v.trim().length<=max && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v),'Please enter valid text within the field limit.');
  check(!required || v.trim(),'Complete all required fields.');
  return v.trim();
}
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validSlug=v=>typeof v==='string'&&v.length<=80&&slugPattern.test(v)&&! /^(con|aux|prn|nul|com\d|lpt\d)$/.test(v);
const mediaPattern=/^\/media\/([a-f0-9]{32})\/([a-z0-9-]{1,110})\.(jpg|webp|png|pdf)$/;
function locate(src){
  const m=typeof src==='string'&&src.match(mediaPattern);
  if(!m)return null;
  if(options.media)return options.media.get(src)||null;
  const folder=path.join(uploads,m[1]);
  const meta=path.join(folder,'meta.json');
  if(!fs.existsSync(meta))return null;
  const info=JSON.parse(fs.readFileSync(meta,'utf8'));
  if(info.slug!==m[2] || (info.ext!==m[3] && !(info.ext==='jpg'&&m[3]==='webp')))return null;
  return { ...info,file:path.join(folder,'file.'+m[3]),type:m[3] };
}
async function upload(bytes,slug,kind){
  check((validSlug(slug)|| (kind==='aid' && validSlug(slug.replace(/-visual-aid$/,'')))) && ['photo','aid','image','logo','pdf'].includes(kind),'Please check the file name.');
  check(bytes.length>0,'Choose a non-empty file.');
  const digest=crypto.createHash('sha256').update(kind+'|'+slug+'|').update(bytes).digest('hex').slice(0,32);
  const folder=path.join(uploads,digest);
  const ext=kind==='pdf'?'pdf':kind==='logo'?'png':'jpg';
  const src='/media/'+digest+'/'+slug+'.'+ext;
  const previous=locate(src);
  if(previous)return {src,width:previous.width,height:previous.height};
  const info={slug,ext,kind};
  const temp=fs.mkdtempSync(path.join(uploads,'.new-'));
  try{
    if(kind==='pdf'){
      check(bytes.subarray(0,5).toString()==='%PDF-' && bytes.subarray(-2048).includes('%%EOF'),'Select a valid PDF document.');
      fs.writeFileSync(path.join(temp,'file.pdf'),bytes);
    }else{
      const input=sharp(bytes,{limitInputPixels:45000000,failOn:'error'});
      const meta=await input.metadata();
      check(['png','jpeg','webp'].includes(meta.format) && (!meta.pages || meta.pages===1),'Use a JPG, PNG or WebP image.');
      const image=input.rotate().resize({width:kind==='logo'?1800:7680,height:7680,fit:'inside',withoutEnlargement:true});
      const converted=kind==='logo'?image.png():image.flatten({background:'#fff'}).jpeg({quality:94,mozjpeg:true});
      const file=path.join(temp,'file.'+ext);
      const result=await converted.toFile(file);
      info.width=result.width;info.height=result.height;
      if(kind!=='logo')await sharp(file).resize({width:800,withoutEnlargement:true}).webp({quality:88}).toFile(path.join(temp,'file.webp'));
    }
    fs.writeFileSync(path.join(temp,'meta.json'),JSON.stringify(info));
    if(!fs.existsSync(folder))fs.renameSync(temp,folder);
    return {src,width:info.width,height:info.height};
  }catch(e){
    if(e.status)throw e;
    if(e.code==='ENOSPC'||e.code==='EACCES')throw e;
    check(false,'Cannot open this file. Use a JPG, PNG or WebP up to 45 megapixels, or a PDF for documents.');
  }finally{
    if(path.dirname(temp)===uploads && path.basename(temp).startsWith('.new-')){
      for(const file of ['file.jpg','file.png','file.webp','file.pdf','meta.json']){
        const f=path.join(temp,file);if(fs.existsSync(f))fs.unlinkSync(f);
      }
      if(fs.existsSync(temp))fs.rmdirSync(temp);
    }
  }
}
function history(){
  if(options.history)return options.history.map(x=>x.key);
  return fs.readdirSync(historyDir).filter(n=>/^\d{10}\.json$/.test(n)).sort().reverse();
}
function categoryPhotos(state,category){
  if(!state.site.visibility.photo)return [];
  const choices=state.products.filter(p=>p.status==='visible'&&p.category===category&&
    !p.hidden?.category&&!p.hidden?.name&&!p.hidden?.photo&&p.productImages?.[0]?.src);
  const preferred=categoryPicks[category];
  return choices.sort((a,b)=>Number(b.slug===preferred)-Number(a.slug===preferred)).map(p=>{
    const photo=p.productImages[0].src;
    return {slug:p.slug,name:p.brandName,src:photo.startsWith('/media/')?photo.replace(/\.jpg$/,'.webp'):'/catalog/photos/'+p.path+'.webp'};
  });
}
function view(state){
  const log=options.history?options.history.slice(0,25).map(({key,label,time})=>({key,label,time})):history().slice(0,25).map(f=>{
    const {label,time}=JSON.parse(fs.readFileSync(path.join(historyDir,f),'utf8'));
    return {label,time,key:f};
  });
  return {...state,history:log,original:defaults.site,visibilityGroups,mapRegions,search:search.editorEntries(state),
    categoryPhotos:state.categories.map(category=>categoryPhotos(state,category))};
}
function commit(before,after,label){
  after.version=before.version+1;
  after.updated=new Date().toISOString();
  if(options.commit)return options.commit(before,after,label);
  const backup=path.join(historyDir,String(before.version).padStart(10,'0')+'.json');
  fs.writeFileSync(backup,JSON.stringify({time:after.updated,label,data:before}),{mode:0o600});
  const tmp=path.join(dir,crypto.randomUUID()+'.tmp');
  fs.writeFileSync(tmp,JSON.stringify(after,null,2),{flag:'wx',mode:0o600,flush:true});
  fs.renameSync(tmp,saved);
  // Only our automatically generated revisions are rotated. Trash and media stay intact.
  for(const f of history().slice(30))fs.unlinkSync(path.join(historyDir,f));
  return view(get());
}
function art(src,old,kind,name){
  if(!src)return;
  if(old && old.src===src)return old;
  const details=locate(src);
  check(details&&details.kind===kind&&details.slug===name,'Select an image for this product again.');
  return {src,width:details.width,height:details.height};
}
function retailDetails(input,previous){
  // Older editor tabs send no retail object. Keep previously saved settings in that case.
  if(input===undefined)return previous;
  check(input && typeof input==='object' && !Array.isArray(input),'Check the optional product details.');
  const values={},display={};
  for(const [key,label] of [['mrp','MRP'],['packSize','pack size'],['gst','GST']]){
    const raw=input[key]??'';
    const isPack=key==='packSize';
    const value=text(raw,isPack?60:16,false);
    const show=input.display?.[key]??false;
    check(typeof show==='boolean','Select which details to show.');
    check(!show||value,'Enter '+label+' or turn off its visibility.');
    if(!value)continue;
    if(isPack){
      check(!/[\r\n]/.test(value),'Use one line for the pack size.');
      values[key]=value;
    }else{
      check(/^(?:\d+|\d*\.\d{1,2})$/.test(value),'Enter '+label+' as a non-negative number with up to two decimal places.');
      const amount=Number(value);
      check(amount<=(key==='gst'?100:99999999.99),key==='gst'?'GST must be between 0 and 100%.':'Check the MRP amount.');
      values[key]=key==='mrp'?amount.toFixed(2):String(amount);
    }
    display[key]=show;
  }
  return Object.keys(values).length?{...values,display}:undefined;
}
function hiddenFields(v,prior){
  if(v===undefined)return prior;
  check(v&&typeof v==='object'&&!Array.isArray(v),'Check visibility settings.');
  const hidden={};
  for(const field of ['name','form','category','area','composition','photo','aid','download','enquiry','marketer','related','seo']){
    if(v[field]!==undefined)check(typeof v[field]==='boolean','Check visibility settings.');
    if(v[field])hidden[field]=true;
  }
  return Object.keys(hidden).length?hidden:undefined;
}
function product(v,prior,state){
  check(v&&typeof v==='object');
  const brandName=text(v.brandName,90);
  const dosageForm=text(v.dosageForm,65);
  const slug=prior?.slug??v.path;
  const url=prior?.path??v.path;
  check(validSlug(url),'Use lowercase letters, numbers and hyphens in the product link.');
  check(!rules.has('/product-portfolio/'+url) && !rules.has('/doctor-presentation/'+url),'This address is an older product link. Choose a different address.');
  check(!state.products.some(item=>item!==prior&&[item.path,item.slug].includes(url)),'That product link is already in use. Check Trash or use a different link.',422);
  check(state.categories.includes(v.category)&&state.areas.includes(v.area),'Choose a category and therapeutic area.');
  check(['draft','visible','hidden'].includes(v.status),'Choose a product status.');
  const visible=v.status==='visible';
  const hidden=hiddenFields(v.hidden,prior?.hidden);
  const composition=text(v.composition,3500,visible&&!hidden?.composition);
  const photo=art(v.photo,prior?.productImages?.[0],'photo',url);
  const aid=art(v.aid,prior&&{src:prior.visualAidImage,width:prior.visualAidWidth,height:prior.visualAidHeight},'aid',url+'-visual-aid');
  check(!visible||photo||aid||hidden?.photo,'Add a product photo or visual aid, or save this product as a draft.');
  return {slug,path:url,brandName,dosageForm,composition,category:v.category,area:v.area,status:v.status,
    hidden,retail:retailDetails(v.retail,prior?.retail),
    productImages:photo?[{...photo,label:brandName+' '+dosageForm}]:[],
    visualAidImage:aid?.src||'',visualAidWidth:aid?.width||0,visualAidHeight:aid?.height||0,
    seoImage:prior?.seoImage,aidSeoTitle:prior?.aidSeoTitle,aidSeoDescription:prior?.aidSeoDescription,aidSeoImage:prior?.aidSeoImage,
    seoTitle:text(v.seoTitle||'',100,false),seoDescription:text(v.seoDescription||'',240,false),updated:new Date().toISOString()};
}
const mediaKeys=/^(image\d?|.*Image|portrait|logo|card|mrp)$/;
const policyKeys={privacy:'browsing',terms:'site-use',cookies:'your-choice'};
function coverage(value){
  check(Array.isArray(value)&&value.length<=mapRegions.length,'Choose states from the map list.');
  const used=new Set();
  return value.map(entry=>{
    const region=mapRegions.find(r=>r.id===entry?.state);
    check(region&&!used.has(region.id),'Choose each state or territory only once.');
    used.add(region.id);
    const ids=entry.districts;
    check(Array.isArray(ids)&&ids.length<=region.districts.length&&new Set(ids).size===ids.length&&
      ids.every(id=>region.districts.some(d=>d.id===id)),'Choose districts that belong to '+region.name+'.');
    // Only IDs are saved. Marker coordinates and public labels always come from the map data.
    return {state:region.id,districts:[...ids]};
  });
}
function section(key,input,state){
  check(key!=='search'&&Object.hasOwn(defaults.site,key)&&input&&typeof input==='object');
  const schema=defaults.site[key], old=state.site[key], result={};
  for(const [name,original] of Object.entries(schema)){
    // Keep new settings when a form was opened before the last deployment.
    const v=Object.hasOwn(input,name)?input[name]:old[name];
    if(key==='presence'&&name==='coverage'){result[name]=coverage(v);continue}
    if(key==='categories'&&/^product[0-6]$/.test(name)){
      const category=state.categories[Number(name.slice(-1))];
      check(v===''||v===old[name]||categoryPhotos(state,category).some(p=>p.slug===v),'Choose an available photo for '+category+'.');
      result[name]=v;continue;
    }
    if(typeof original==='boolean'){check(typeof v==='boolean');result[name]=v;continue}
    if(typeof original==='number'){check(Number.isFinite(v)&&v>=1&&v<=60,'Choose a duration from 1 to 60 seconds.');result[name]=v;continue}
    if(mediaKeys.test(name)){
      const kind=['mrp','card'].includes(name)?'pdf':name==='logo'?'logo':'image';
      check(v===old[name]||v===original||locate(v)?.kind===kind,'Please choose a valid file again.');
    }
    if(/^featured[A-C]$/.test(name)){
      check(v===''||v===old[name]||state.products.some(p=>p.slug===v&&p.status==='visible'),'Choose a visible product.');
      result[name]=v;continue;
    }
    const limit=key==='presence'&&name==='heading'?60:name==='directorMessage'?3000:
      name==='messageTitle'||key==='profile'&&name!=='intro'?90:policyKeys[key]?4500:1500;
    result[name]=text(v,limit);
    if(key==='presence'&&name==='heading'||name==='messageTitle'||key==='profile'&&name.endsWith('Title')){
      check(/[^\s.]/.test(v),'Enter a heading with visible text.');
    }
    if(['blue','teal','footer'].includes(name))check(/^#[a-fA-F0-9]{6}$/.test(v),'Please select a valid colour.');
  }
  if(key==='hero'){
    state.site.visibility.showBrands=result.showBrands;
    check(['/about','/product-portfolio','/doctor-presentation','/#portfolio','/#our-presence','/#about-us','/company-info','/contact','/#patients-and-doctors'].includes(result.link),'Choose a page for the button.');
    check(['models','photos'].includes(result.mode));
    const selected=[result.featuredA,result.featuredB,result.featuredC].filter(Boolean);
    if(result.mode==='photos'&&result.showBrands){
      check(selected.some(id=>state.products.some(p=>p.status==='visible'&&p.slug===id)),'Choose at least one visible product.');
      check(new Set(selected).size===selected.length,'Choose each product only once.');
    }
    check(result.link!=='/#our-presence'||state.site.presence.showPresence,'The Our Presence section is hidden.');
    check(result.link!=='/#about-us'||state.site.home.showAbout,'The About Us preview is hidden.');
    check(result.link!=='/#portfolio'||state.site.visibility.categories,'Product categories are hidden.');
    check(result.link!=='/#patients-and-doctors'||state.site.home.showCare,'The patients and doctors section is hidden.');
  }
  if(key==='home'||key==='presence'||key==='visibility'){
    const links={showPresence:'/#our-presence',showAbout:'/#about-us',showCare:'/#patients-and-doctors',categories:'/#portfolio'};
    for(const [field,destination] of Object.entries(links)){
      if(result[field]===false&&state.site.visibility[field]&&state.site.hero.link===destination)
        check(false,'Change the opening banner button link before hiding this section.');
    }
  }
  if(key==='company'){
    check(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(result.email),'Check the email address.');
    for(const k of ['phone','whatsapp'])check(/^\+?[\d ()-]+$/.test(result[k])&&/^[1-9]\d{7,14}$/.test(result[k].replace(/\D/g,'')),'Enter a number including the country code.');
    check(/^\d{4}$/.test(result.year),'Enter a four-digit year.');
  }
  if(policyKeys[key])state.policyDates={...state.policyDates,[policyKeys[key]]:new Date().toISOString().slice(0,10)};
  if(key==='visibility'){
    state.site.home.showAbout=result.showAbout;
    state.site.home.showCare=result.showCare;
    state.site.presence.showPresence=result.showPresence;
    state.site.profile.showCompanyMap=result.showCompanyMap;
    state.site.hero.showBrands=result.showBrands;
    state.site.company.showWhatsApp=result.showWhatsApp;
  }
  state.site[key]=result;
  prepareSite(state.site,defaults.site);
}
function changeSearch(state,key,value){
  check(value && typeof value==='object' && !Array.isArray(value),'Check your search settings.');
  const row=search.editorEntries(state).rows.find(item=>item.key===key);
  check(row,'This page is no longer available.',404);
  const title=text(value.title,100,row.group==='pages');
  const description=text(value.description,240,row.group==='pages');
  let image=row.image;
  if(Object.hasOwn(value,'image') && value.image!==(image?.src||'')){
    image=undefined;
    if(value.image!==''){
      const meta=locate(value.image);
      check(meta?.kind==='image' && meta.slug===(row.group==='pages'?'seo-page':'seo-item'),
        'Select a valid sharing image.');
      image={src:value.image,width:meta.width,height:meta.height};
    }
  }
  const now=new Date().toISOString();
  if(row.group==='pages'){
    const s=state.site;
    const {field}=search.pages[key];
    if(key==='home'){
      const name=text(value.name,70);
      s.search.name=name===s.company.name?'':name;
      s.hero.title=title;
    }
    if(field)s[field[0]][field[1]]=description;
    s.search.pages[key]={
      title:key==='home'||title===row.defaultTitle?undefined:title,
      description:field?undefined:description,image,updated:now,
    };
  }else{
    const visual=row.group==='aids';
    const p=state.products.find(item=>key===(visual?'aid-':'product-')+item.slug);
    const prefix=visual?'aidSeo':'seo';
    p[prefix+'Title']=title;
    p[prefix+'Description']=description;
    p[prefix+'Image']=image;
    p.updated=now;
  }
  return 'Updated search appearance for '+row.label+(row.group==='aids'?' visual aid':'');
}
function action(cmd,actor){
  const before=get();
  check(cmd.version===before.version,'The website changed in another tab. Reload before editing.',409);
  let state=structuredClone(before);
  const idx=state.products.findIndex(p=>p.slug===cmd.id);
  const prior=state.products[idx];
  let label;
  if(cmd.op==='product'){
    if(cmd.id)check(prior&&prior.status!=='trash','Product unavailable.');
    const p=product(cmd.value,prior,state);
    if(prior)state.products[idx]=p;else state.products.push(p);
    label=(prior?'Edited ':'Added ')+p.brandName;
  }else if(['trash','restore','draft','visible','hidden'].includes(cmd.op)){
    check(!!prior,'Product unavailable.');
    const p=prior;
    if(cmd.op==='trash'){
      check(p.status!=='trash');p.was=p.status;p.status='trash';label='Deleted '+p.brandName;
    }else if(cmd.op==='restore'){
      check(p.status==='trash');p.status=p.was||'draft';delete p.was;label='Restored '+p.brandName;
    }else{
      check(p.status!=='trash');
      if(cmd.op==='visible')check((p.composition||p.hidden?.composition)&&(p.visualAidImage||p.productImages?.length||p.hidden?.photo),'Edit the product to add the missing composition or photo, or hide those fields.');
      p.status=cmd.op;label=(p.status==='visible'?'Showed ':'Hid ')+p.brandName;
    }
    p.updated=new Date().toISOString();
  }else if(cmd.op==='search'){
    label=changeSearch(state,cmd.key,cmd.value);
  }else if(cmd.op==='section'){
    section(cmd.key,cmd.value,state);
    label='Changed '+({visibility:'site visibility',hero:'hero banner',home:'home sections',presence:'Our Presence',profile:'Company Information',categories:'product categories',about:'About us',principles:'mission and vision',company:'contact details',brand:'branding',catalogue:'portfolio and visual aids',documents:'downloads',privacy:'privacy policy',terms:'terms and conditions',cookies:'cookie policy'})[cmd.key];
  }else if(cmd.op==='revert'){
    check(history().includes(cmd.key),'Revision no longer available.');
    const entry=options.history?{data:options.restore}:JSON.parse(fs.readFileSync(path.join(historyDir,cmd.key),'utf8'));
    state=entry.data;label='Restored revision '+state.version;
  }else check(false,'Unknown change.');
  return commit(before,state,actor?label+' · '+actor:label);
}
return {dir,get,view,check,action,upload,locate,rules};
}
module.exports={createStore};
