'use strict';

// Apply the same defaults to existing installations, restored revisions and the editor.
function prepareSite(s, defaults) {
  for (const section of ['presence', 'profile', 'about', 'categories']) {
    s[section] = { ...structuredClone(defaults[section]), ...s[section] };
  }
  // Migrate only the previous stock descriptions. Preserve all saved custom copy.
  if (!s.search) {
    if (s.hero.description === 'Macron Health Care is an Indian pharmaceutical company with a portfolio of branded formulations across a range of dosage forms.') s.hero.description = defaults.hero.description;
    if (s.about.description === 'Macron Health Care is an Indian pharmaceutical company established in 1999.') s.about.description = defaults.about.description;
    if (s.catalogue.portfolioText === 'Explore Macron Health Care product photos, compositions and dosage forms. Download the latest product card and MRP list.') s.catalogue.portfolioText = defaults.catalogue.portfolioText;
    if (s.catalogue.visualText === 'Explore Macron Health Care visual aids and create a PDF or PowerPoint presentation.') s.catalogue.visualText = defaults.catalogue.visualText;
    s.search = structuredClone(defaults.search);
  }
  s.hero.headline = s.hero.headline.replace(/^(Care you\s+can )trust(?=\.?\s*$)/i, '$1Trust');
  s.hero.brandTitle = s.hero.brandTitle.replace(/^Featured brands(?=\.?\s*$)/i, 'Featured Brands');
  s.categories.heading = s.categories.heading.replace(/^Product portfolio(?=\.?\s*$)/i, 'Product Portfolio');
  s.catalogue.portfolioTitle = s.catalogue.portfolioTitle.replace(/^Product portfolio\.?\s*$/i, 'Product Portfolio');
  s.catalogue.visualTitle = s.catalogue.visualTitle.replace(/^Visual aids\.?\s*$/i, 'Visual Aids');
  if ('navTitle' in s.hero && s.hero.view === 'View products') s.hero.view = defaults.hero.view;
  delete s.hero.seconds;
  delete s.hero.navTitle;
  delete s.hero.navBrands;
  s.visibility = {
    ...defaults.visibility, ...s.visibility,
    showBrands: s.hero.showBrands, showAbout: s.home.showAbout, showCare: s.home.showCare,
    showWhatsApp: s.company.showWhatsApp, showPresence: s.presence.showPresence,
    showCompanyMap: s.profile.showCompanyMap
  };
}
module.exports = { prepareSite };
