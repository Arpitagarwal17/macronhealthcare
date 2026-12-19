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
assert.equal(view.mapRegions.length, 7);
assert.equal(view.mapRegions.flatMap(r => r.points).length, 39);
assert.equal(view.categoryPhotos[0][0].slug, 'vtrocef-500');

const home = {role:'staff',permissions:['home']};
const company = {role:'staff',permissions:['company']};
for (const [person, allowed, denied] of [[home,'presence','profile'], [company,'profile','presence']]) {
  const filtered = filterView(view, person);
  assert.ok(filtered.mapRegions && filtered.site[allowed]);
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
console.log('Passed migration, staff permissions, visibility, links, category photos and director message checks.');
