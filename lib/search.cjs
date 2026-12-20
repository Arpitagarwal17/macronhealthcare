'use strict';

const descriptions = require('../content/product-descriptions.json');
const originals = new Map(require('../content/defaults.json').products.map(p => [p.slug, p]));

// One definition for published metadata, the editor and its previews.
// Existing controls for the hero, About and catalogue retain their original fields.
const pages = {
  home:      {label:'Homepage',path:'/',field:['hero','description']},
  portfolio: {label:'Product Portfolio',path:'/product-portfolio',field:['catalogue','portfolioText']},
  visual:    {label:'Visual Aids',path:'/doctor-presentation',field:['catalogue','visualText']},
  about:     {label:'About Us',path:'/about',field:['about','description']},
  company:   {label:'Company Information',path:'/company-info',description:'Meet our leadership and explore our presence across India.'},
  contact:   {label:'Contact Us',path:'/contact',description:'Connect with our team for product information, business enquiries and assistance.'},
  privacy:   {label:'Privacy Policy',path:'/privacy-policy',description:'How Macron Health Care uses your information when you visit this website or contact us, and how to make a privacy request.'},
  terms:     {label:'Terms & Conditions',path:'/terms-and-conditions',description:'Terms for using Macron Health Care’s website, product information and downloads.'},
  cookies:   {label:'Cookie Policy',path:'/cookie-policy',description:'How Macron Health Care uses browser storage and how to manage your preferences or clear saved data.'},
};
const siteName = s => s.search.name || s.company.name;
const card = src => ({src,width:1200,height:630});
function pageEntry(s, key) {
  const {label,path,field,description} = pages[key];
  const custom = s.search.pages[key] || {};
  const heading = key==='portfolio' ? s.catalogue.portfolioTitle : key==='visual' ? s.catalogue.visualTitle : label;
  const defaultTitle = key==='home' ? siteName(s)+' | Pharmaceutical Company in India' : heading+' | '+siteName(s);
  const baseDescription = field ? s[field[0]][field[1]] : description;
  return {key,label,path,group:'pages',defaultTitle,
    title:key==='home' ? s.hero.title : custom.title || defaultTitle,
    description:field ? baseDescription : custom.description || baseDescription,
    image:custom.image, defaultImage:card(key==='home'?'/opengraph-image':'/share/'+key)};
}
function productDescription(name,composition,company) {
  if (!composition) return name+' | '+company;
  // Preserve quantity qualifiers and never cut a strength or ingredient halfway.
  const formula=composition.replace(/\.$/,'');
  const full=name+'. '+formula+'.';
  if (full.length<=105) return full;
  return name+'. View the composition and ingredient strengths from '+company+'.';
}
function reviewedDescription(p) {
  const original=originals.get(p.slug);
  // Do not publish old strengths after an edit, rename or visibility change.
  if (!original || !p.composition || p.hidden?.seo || p.hidden?.name || p.hidden?.form || p.hidden?.composition ||
      ['brandName','dosageForm','composition'].some(key=>original[key]!==p[key])) return;
  return descriptions[p.slug];
}
function productEntry(s, p, visual=false) {
  const name=p.brandName.toLowerCase().includes(p.dosageForm.toLowerCase())?p.brandName:p.brandName+' '+p.dosageForm;
  const label=name+(visual?' visual aid':'');
  const brand=siteName(s);
  const suffix=' | '+brand;
  const shortForm=p.dosageForm.replace(/^(Extended Release|Sustained Release|Soft Gelatin|Dispersible) /i,'').replace(/ Dispo Pack$/i,'');
  const heading=(!shortForm||name===p.brandName||p.brandName.toLowerCase().endsWith(' oil'))?p.brandName:p.brandName+' '+shortForm;
  const defaultTitle=heading+(visual?' Visual Aid':'')+suffix;
  const copy=reviewedDescription(p);
  const defaultDescription=copy ? copy+(visual?' View the visual aid.':'') : productDescription(label,p.composition,s.company.name);
  const photo=visual?null:p.productImages?.[0];
  const image=photo || (p.visualAidImage?{src:p.visualAidImage,width:p.visualAidWidth,height:p.visualAidHeight}:null);
  return {
    key:(visual?'aid-':'product-')+p.slug, group:visual?'aids':'products',label:name,
    path:(visual?'/doctor-presentation/':'/product-portfolio/')+(p.path||p.slug),
    defaultTitle,defaultDescription,
    title:(visual?p.aidSeoTitle:p.seoTitle)||defaultTitle,
    description:(visual?p.aidSeoDescription:p.seoDescription)||defaultDescription,
    image:visual?p.aidSeoImage:p.seoImage,
    defaultImage:image?{src:image.src,width:image.width,height:image.height}:card('/opengraph-image'),
  };
}
function editorEntries(state) {
  const s=state.site, rows=Object.keys(pages).map(key=>pageEntry(s,key));
  const products=state.products.filter(p=>p.status!=='trash').sort((a,b)=>a.brandName.localeCompare(b.brandName,'en',{numeric:true}));
  for (const visual of [false,true]) {
    for (const p of products) {
      if (visual&&!p.visualAidImage) continue;
      const row=productEntry(s,p,visual);
      row.status=p.status;
      const hidden=p.hidden||{};
      row.suppressed=!!(hidden.name||hidden.form||hidden.composition||hidden.seo||!s.visibility.form||!s.visibility.composition||
        (visual && (hidden.aid||!s.visibility.aid)));
      row.customTitle=!!(visual?p.aidSeoTitle:p.seoTitle);
      row.customDescription=!!(visual?p.aidSeoDescription:p.seoDescription);
      rows.push(row);
    }
  }
  return {name:siteName(s),rows};
}
module.exports={pages,siteName,pageEntry,productEntry,editorEntries};
