'use strict';

// Shared by the server renderer and the local / hosted admin preview.
// Return only printable state names, paths and anonymous pin coordinates.
function presenceLayout(regions, coverage) {
  const labels = [], points = [], shapes = [];
  for (const {state, districts} of coverage) {
    const region = regions.find(item => item.id === state);
    if (!region) continue;
    const {name, line, x, y, shape} = region;
    shapes.push(shape);
    labels.push({name, line, x, y});
    for (const id of districts) {
      const district = region.districts.find(item => item.id === id);
      if (district) points.push(district.pt);
    }
  }
  // Keep callouts legible at phone widths. For crowded areas use a flowing name list.
  const list = labels.length > 10 || labels.some((a, i) =>
    !a.line || labels.slice(0, i).some(b => (a.x < 340) === (b.x < 340) && Math.abs(a.y - b.y) < 30));
  if (list) labels.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return {labels, list, points, shape:shapes.join('')};
}

if (typeof module !== 'undefined') module.exports = {presenceLayout};
