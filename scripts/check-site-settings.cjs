'use strict';

// Run from the repository root. These checks use only in-memory content.
const assert = require('node:assert/strict');
const { createStore } = require('../admin/store.cjs');
const { authorize, filterView } = require('../admin/permissions.cjs');
const defaults = require('../content/defaults.json');

function store(website) {
  return createStore({cloud:true, website, history:[], commit:(_, next) => next});
}
function save(website, key, value) {
  return store(website).action({op:'section', version:website.version, key, value});
}

// Existing sites and old history entries lack these fields.
const legacy = structuredClone(defaults);
delete legacy.site.presence;
delete legacy.site.profile;
delete legacy.site.visibility.showPresence;
delete legacy.site.visibility.showCompanyMap;
delete legacy.site.visibility.directorMessage;
delete legacy.site.about.messageTitle;
delete legacy.site.about.directorMessage;
delete legacy.site.categories.product0;
legacy.site.home.aboutTitle = 'Saved homepage heading';
legacy.site.company.address2 = 'Saved depot address';
const memory = store(legacy);
const current = memory.get();
const view = memory.view(current);
assert.equal(current.site.home.aboutTitle, legacy.site.home.aboutTitle);
assert.equal(current.site.company.address2, legacy.site.company.address2);
assert.deepEqual(current.site.presence, defaults.site.presence);
assert.deepEqual(current.site.profile, defaults.site.profile);
assert.equal(current.site.about.directorMessage, defaults.site.about.directorMessage);
assert.deepEqual(Object.values(view.visibilityGroups).flatMap(group => Object.keys(group)).sort(),
  Object.keys(current.site.visibility).sort());
const { presenceLayout } = require('../admin/presence.js');
const { mapRegions } = view;
const initial = current.site.presence.coverage;
const layout = presenceLayout(mapRegions, initial);
assert.equal(mapRegions.length, 36);
assert.equal(new Set(mapRegions.map(r => r.id)).size, mapRegions.length);
assert.equal(layout.labels.length, 7);
assert.equal(layout.points.length, 39);
assert.equal(layout.list, false);
assert.equal(mapRegions.flatMap(r => r.districts).length, 792);
for (const region of mapRegions) {
  assert.ok(region.name && region.shape && region.districts.length);
  assert.equal(new Set(region.districts.map(d => d.id)).size, region.districts.length);
  for (const {id, name, pt: [x, y]} of region.districts) {
    assert.ok(id && name && x >= 0 && x <= 680 && y >= 0 && y <= 456);
  }
}
const gujarat = mapRegions.find(r => r.name === 'Gujarat');
const surat = gujarat.districts.find(d => d.name === 'Surat');
const extra = {state:gujarat.id, districts:[surat.id]};
const original = structuredClone(defaults);
delete original.site.presence.coverage;
assert.deepEqual(store(original).get().site.presence.coverage, initial);
const added = save(original, 'presence', {coverage:[...initial, {...extra, title:'Ignored'}]});
const saved = store(added).get().site.presence.coverage;
assert.deepEqual(saved, [...initial, extra]);
const projected = presenceLayout(mapRegions, saved);
assert.ok(projected.shape.includes(gujarat.shape) && projected.labels.some(l => l.name === 'Gujarat'));
assert.equal(projected.points.length, 40);
assert.deepEqual(projected.points.at(-1), surat.pt);
assert.ok(!JSON.stringify(projected).includes('Surat'));
const noPins = save(added, 'presence', {coverage:[{state:gujarat.id, districts:[]}]});
const only = presenceLayout(mapRegions, noPins.site.presence.coverage);
assert.equal(only.labels.length, 1);
assert.equal(only.points.length, 0);
assert.equal(only.shape, gujarat.shape);
const empty = save(noPins, 'presence', {coverage:[]});
assert.deepEqual(store(empty).get().site.presence.coverage, []);
assert.equal(presenceLayout(mapRegions, []).shape, '');
assert.deepEqual(save(added, 'profile', {showPoints:false}).site.presence.coverage, saved);
assert.deepEqual(save(added, 'presence', {heading:'Map'}).site.presence.coverage, saved);
const all = mapRegions.map(r => ({state:r.id, districts:r.districts.map(d => d.id)}));
const dense = presenceLayout(mapRegions, save(added, 'presence', {coverage:all}).site.presence.coverage);
assert.ok(dense.list && dense.labels.length === 36 && dense.points.length === 792);
for (const coverage of [null, {}, [null], [extra, extra], [{...extra, state:'invalid'}],
  [{...extra, districts:[surat.id, surat.id]}], [{...extra, districts:['bad']}],
  [{...extra, districts:[initial[0].districts[0]]}], [{...extra, districts:'Surat'}]]) {
  assert.throws(() => save(current, 'presence', {coverage}), {status:400});
}
assert.equal(view.categoryPhotos[0][0].slug, 'vtrocef-500');

const home = {role:'staff',permissions:['home']};
const company = {role:'staff',permissions:['company']};
for (const [person, allowed, denied] of [[home,'presence','profile'], [company,'profile','presence']]) {
  const filtered = filterView(view, person);
  assert.ok(filtered.site[allowed]);
  if (person === home) assert.deepEqual(filtered.mapRegions, mapRegions);
  else {
    assert.equal(filtered.mapRegions, undefined);
    assert.deepEqual(filtered.mapPreview, layout);
  }
  assert.equal(filtered.site[denied], undefined);
  authorize(person, {op:'section',key:allowed}, current);
  assert.throws(() => authorize(person, {op:'section',key:denied}, current));
}
assert.equal(filterView(view,company).categoryPhotos, undefined);

const edited = save(legacy, 'presence', {showPresence:false,showStates:false,heading:'Coverage'});
assert.equal(edited.site.visibility.showPresence, false);
assert.equal(edited.site.profile.showCompanyMap, true);
assert.equal(edited.site.home.showAbout, true);
assert.equal(edited.site.profile.showStates, true);
const restored = save(edited, 'visibility', {showPresence:true, showCompanyMap:false});
assert.equal(restored.site.presence.showPresence, true);
assert.equal(restored.site.presence.heading, 'Coverage');
assert.equal(restored.site.profile.showCompanyMap, false);
assert.equal(restored.site.presence.showStates, false);
assert.throws(() => save(edited,'hero',{link:'/#our-presence'}));
const linked = save(restored,'hero',{link:'/#our-presence'});
assert.throws(() => save(linked,'visibility',{showPresence:false}));
assert.throws(() => save(linked,'presence',{showPresence:false}));
assert.throws(() => save(current,'presence',{heading:'...'}));
assert.throws(() => save(current,'categories',{product0:'mactuss'}));
const changed = save(current,'categories',{product0:'vtrocef-250'});
assert.equal(changed.site.categories.product0,'vtrocef-250');
const note = save(current,'about',{directorMessage:'Paragraph one.\n\nParagraph two.'});
assert.equal(note.site.about.description,current.site.about.description);
assert.equal(note.site.about.directorMessage,'Paragraph one.\n\nParagraph two.');
assert.deepEqual(note.products, current.products);
console.log('Passed map coverage, migration, staff permissions, visibility, links, category photos and director message checks.');
