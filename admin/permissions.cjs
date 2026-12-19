
'use strict';

const groups=[
  {title:'Products',fields:{
    create:'Add products as drafts',details:'Edit product details',media:'Photos and visual aids',pricing:'MRP, pack size and GST',publish:'Publish, hide and show details',trash:'Delete and restore products',seo:'Product search titles and descriptions'
  }},
  {title:'Website',fields:{siteSeo:'Website SEO, site name and sharing images',home:'Home page, categories and Our Presence',about:'About us',company:'Contact and company details',documents:'Product and MRP PDFs',catalogue:'Portfolio and Visual Aids pages',brand:'Appearance and menus',visibility:'Website visibility',policies:'Privacy, terms and cookies'}}
];
const sections={hero:'home',home:'home',presence:'home',categories:'home',about:'about',principles:'about',company:'company',profile:'company',brand:'brand',visibility:'visibility',documents:'documents',catalogue:'catalogue',privacy:'policies',terms:'policies',cookies:'policies'};
const keys=groups.flatMap(g=>Object.keys(g.fields));
const isOwner=u=>u?.role==='owner';
const allows=(u,key)=>!!u&&typeof key==='string'&&(isOwner(u)||u.permissions.includes(key));
function check(test,msg='You do not have permission for that change.',status=403){
  if(!test)throw Object.assign(new Error(msg),{status});
}
function permissions(value){
  check(Array.isArray(value)&&value.every(k=>keys.includes(k)),'Check the selected permissions.',400);
  return [...new Set(value)];
}
function productCheck(u,cmd,state){
  const v=cmd.value;
  check(v&&typeof v==='object','Invalid product details.',400);
  const p=state.products.find(x=>x.slug===cmd.id);
  if(cmd.id)check(p&&p.status!=='trash','Product unavailable.',404);
  else check(allows(u,'create'));
  if(p&&!allows(u,'details'))for(const field of ['brandName','dosageForm','composition','category','area'])check(v[field]===p[field]);
  if(!allows(u,'media'))check((v.photo||'')===(p?.productImages?.[0]?.src||'')&&(v.aid||'')===(p?.visualAidImage||''));
  if(!allows(u,'seo')){
    check(!v.seoTitle&&!v.seoDescription); v.seoTitle=p?.seoTitle;v.seoDescription=p?.seoDescription;
  }
  if(!allows(u,'pricing')){
    check(v.retail===undefined); v.retail=p?.retail;
  }
  if(!allows(u,'publish')){
    check(v.status===(p?.status||'draft'));
    if(v.hidden!==undefined){
      for(const k of new Set([...Object.keys(v.hidden||{}),...Object.keys(p?.hidden||{})]))check((v.hidden?.[k]??false)===(p?.hidden?.[k]??false));
    }
    v.hidden=p?.hidden;
  }
  if(p)check(['details','media','seo','pricing','publish'].some(k=>allows(u,k)));
}
function authorize(u,cmd,state){
  check(cmd&&typeof cmd==='object','Invalid change.',400);
  if(isOwner(u))return;
  switch(cmd.op){
    case 'product':return productCheck(u,cmd,state);
    case 'search':{
      const page=Object.hasOwn(require('../lib/search.cjs').pages,cmd.key);
      check(allows(u,page?'siteSeo':'seo'));
      if(!page && cmd.value && Object.hasOwn(cmd.value,'image'))check(allows(u,'media'));
      return;
    }
    case 'section':{
      check(Object.hasOwn(sections,cmd.key)&&allows(u,sections[cmd.key]));
      return;
    }
    case 'trash':case 'restore':check(allows(u,'trash'));return;
    case 'draft':case 'hidden':case 'visible':check(allows(u,'publish'));return;
    default:check(false);
  }
}
function canUpload(u,kind,name){
  if(isOwner(u))return true;
  switch(kind){
    case 'photo':case 'aid':return allows(u,'media');
    case 'pdf':return allows(u,'documents');
    case 'logo':return allows(u,'brand');
    case 'image':
      if(name==='seo-page')return allows(u,'siteSeo');
      if(name==='seo-item')return allows(u,'seo')&&allows(u,'media');
      return allows(u,sections[String(name).split('-')[0]]);
    default:return false;
  }
}
function filterView(view,u){
  if(isOwner(u))return view;
  const editable=Object.keys(sections).filter(key=>allows(u,sections[key]));
  const site={brand:{logo:view.site.brand.logo},visibility:view.site.visibility};
  const original={};
  for(const k of editable){site[k]=view.site[k];original[k]=view.original[k]}
  if(!site.home)site.home={showAbout:view.site.home.showAbout};
  const canSeeProducts=Object.keys(groups[0].fields).some(k=>allows(u,k));
  const products=canSeeProducts?view.products.filter(p=>p.status!=='trash'||allows(u,'trash')).map(p=>{
    const item={...p};if(!allows(u,'pricing'))delete item.retail;
    if(!allows(u,'seo')){delete item.seoTitle;delete item.seoDescription;delete item.seoImage;
      delete item.aidSeoTitle;delete item.aidSeoDescription;delete item.aidSeoImage}
    return item;
  }):allows(u,'home')?view.products.filter(p=>p.status==='visible').map(({slug,brandName,dosageForm,status})=>({slug,brandName,dosageForm,status})):[];
  const search=allows(u,'siteSeo')||allows(u,'seo')?{name:view.search.name,
    rows:view.search.rows.filter(r=>allows(u,r.group==='pages'?'siteSeo':'seo'))}:undefined;
  return {site,original,products,search,
    mapRegions:allows(u,'home')?view.mapRegions:undefined,
    mapPreview:!allows(u,'home')&&allows(u,'company')
      ?require('./presence.js').presenceLayout(view.mapRegions,view.site.presence.coverage):undefined,
    categoryPhotos:allows(u,'home')?view.categoryPhotos:undefined,
    version:view.version,history:[],categories:view.categories,areas:view.areas,visibilityGroups:allows(u,'visibility')?view.visibilityGroups:{}};
}
module.exports={groups,sections,keys,permissions,allows,check,isOwner,authorize,canUpload,filterView};
