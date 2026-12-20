'use strict';

const assert = require('node:assert/strict');
const defaults = require('../content/defaults.json');
const {createStore} = require('../admin/store.cjs');
const {authorize,canUpload,filterView} = require('../admin/permissions.cjs');
const {pageEntry,productEntry,editorEntries} = require('../lib/search.cjs');

const media=new Map();
function memory(website) {
  return createStore({cloud:true,website,media,history:[],commit:(_,next)=>next});
}
function save(state,key,value,op='search') {
  return memory(state).action({op,key,value,version:state.version});
}
const legacy=structuredClone(defaults);
delete legacy.site.search;
legacy.site.hero.description='Macron Health Care is an Indian pharmaceutical company with a portfolio of branded formulations across a range of dosage forms.';
legacy.site.catalogue.visualText='Original custom copy';
const initial=memory(legacy).get();
assert.equal(pageEntry(initial.site,'home').description,defaults.site.hero.description);
assert.equal(pageEntry(initial.site,'visual').description,'Original custom copy');
const entries=editorEntries(initial);
assert.equal(entries.rows.length,129);
assert.equal(new Set(entries.rows.map(row=>row.path)).size,129);
assert.equal(new Set(entries.rows.map(row=>row.title)).size,129);
assert.equal(new Set(entries.rows.map(row=>row.description)).size,129);
const summaries=require('../content/product-descriptions.json');
assert.deepEqual(Object.keys(summaries).sort(),initial.products.map(p=>p.slug).sort());
for (const item of initial.products) {
  const entry=productEntry(initial.site,item);
  assert.equal(entry.defaultDescription,summaries[item.slug]);
  assert.ok(entry.defaultDescription.includes(item.brandName) && entry.defaultDescription.length<=105);
  assert.ok(entry.defaultTitle.length<=52 && entry.defaultTitle.includes(item.brandName));
  assert.equal(entry.defaultImage.src,item.productImages[0].src);
  assert.ok(!entry.defaultDescription.includes('…') && !entry.defaultDescription.includes('...'));
  const changed={...item,composition:'Revised composition'};
  assert.notEqual(productEntry(initial.site,changed).defaultDescription,entry.defaultDescription);
}
assert.ok(!summaries.drt.includes('mefenamic') && summaries['drt-plus'].includes('mefenamic acid 250 mg'));
for(const strength of [250,500])assert.ok(summaries['vtrocef-'+strength].includes(strength+' mg'));
const home={title:'A local preview',name:'New site name',description:'Revised description'};
const current=save(initial,'home',home);
assert.equal(current.site.company.name,initial.site.company.name);
assert.equal(editorEntries(current).name,home.name);
assert.equal(current.site.hero.description,home.description);
assert.equal(pageEntry(current.site,'home').title,home.title);
const about=save(current,'about',{title:'New About page',description:'New About description'});
assert.equal(about.site.about.description,'New About description');
const updated=save(about,'about',{description:'From the existing editor'},'section');
assert.equal(pageEntry(updated.site,'about').description,'From the existing editor');
assert.equal(pageEntry(updated.site,'about').title,'New About page');
const src='/media/'+'a'.repeat(32)+'/seo-item.jpg';
media.set(src,{kind:'image',slug:'seo-item',width:1200,height:630});
const edit={title:'Apcon custom',description:'Apcon description',image:src};
const changed=save(updated,'product-apcon',edit);
const visual=save(changed,'aid-apcon',{title:'Apcon visual',description:''});
const product=visual.products.find(p=>p.slug==='apcon');
assert.equal(product.composition,initial.products.find(p=>p.slug==='apcon').composition);
assert.equal(productEntry(visual.site,product).image.src,src);
assert.equal(productEntry(visual.site,product).title,edit.title);
assert.equal(productEntry(visual.site,product,true).title,'Apcon visual');
assert.ok(productEntry(visual.site,product,true).description.includes('Each 5 ml'));
const reset=save(visual,'product-apcon',{title:'',description:'',image:''});
assert.equal(reset.products.find(p=>p.slug==='apcon').seoImage,undefined);
assert.throws(()=>save(updated,'company',edit));
assert.throws(()=>save(updated,'home',{...home,name:' '}));
assert.throws(()=>save(updated,'contact',{...home,image:'https://example.test/image.png'}));
assert.throws(()=>save(updated,'missing',home));
assert.throws(()=>save(updated,'search',{pages:{}},'section'));
assert.throws(()=>memory(changed).action({op:'search',key:'home',value:home,version:initial.version}),{status:409});
const siteEditor={role:'staff',permissions:['siteSeo']};
const productsOnly={role:'staff',permissions:['seo']};
const view=memory(visual).view(visual);
assert.equal(filterView(view,siteEditor).search.rows.length,9);
assert.equal(filterView(view,productsOnly).search.rows.length,120);
assert.equal(filterView(view,{role:'staff',permissions:['home']}).search,undefined);
const command=(key,value)=>({op:'search',key,value});
assert.throws(()=>authorize(siteEditor,command('product-apcon',edit),visual),{status:403});
assert.throws(()=>authorize(productsOnly,command('home',home),visual),{status:403});
assert.throws(()=>authorize(productsOnly,command('product-apcon',edit),visual),{status:403});
authorize(productsOnly,command('product-apcon',{title:'Apcon',description:''}),visual);
authorize(siteEditor,command('home',home),visual);
assert.ok(canUpload(siteEditor,'image','seo-page'));
assert.ok(!canUpload(productsOnly,'image','seo-item'));
console.log('Passed 129 unique search entries, migration, permissions, image validation, save and restore checks.');
