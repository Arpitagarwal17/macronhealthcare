// Keep one source for the public site's dark styles. With no explicit choice
// (including without JS), the original media query follows the device.
function scope(rules, condition) {
  const root = `:where(${condition})`;
  rules.walkRules(rule => {
    rule.selectors = rule.selectors.map(selector =>
      /^(html|:root)\b/.test(selector)
        ? selector.replace(/^(html|:root)\b/, `$1${root}`)
        : `${root} ${selector}`
    );
  });
}

module.exports = {
  postcssPlugin: "macron-theme",
  Once(root) {
    root.walkAtRules("media", query => {
      const dark = /^\(prefers-color-scheme:\s*dark\)(?:\s+and\s+(.+))?$/i.exec(query.params);
      if (!dark) return;

      const manual = query.clone();
      scope(query, "html:not([data-theme])");
      scope(manual, 'html[data-theme="dark"]');
      // Preserve any extra conditions such as the mobile menu breakpoint.
      if (dark[1]) {
        manual.params = dark[1];
        query.after(manual);
      } else {
        query.after(manual.nodes.slice());
      }
    });
  },
};
