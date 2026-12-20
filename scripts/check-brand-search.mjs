import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const { outputText } = ts.transpileModule(await read("lib/brandSearch.ts"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { brandIndex, matchBrands, searchKey } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
const { products } = JSON.parse(await read("content/defaults.json"));
const names = products.filter(p => p.status === "visible" && !p.hidden?.name)
  .map(p => ({name: p.brandName, slug: p.path || p.slug, form: p.dosageForm}))
  .sort((a,b) => a.name.localeCompare(b.name, "en", {numeric:true}));
const index = brandIndex(names);
const results = query => matchBrands(index, query).matches.map(p => p.slug);
let checks = 0;
for (const { name, slug, form } of names) {
  const key = searchKey(name);
  for (const query of [name, slug, name + " " + form, key[0] + key[2] + key[1] + key.slice(3),
    key.slice(0, 2) + "z" + key.slice(2), key[0] + key.slice(2), key[0] + "x" + key.slice(2)]) {
    assert.ok(results(query).includes(slug), query + " should include " + slug);
    checks++;
  }
}
const family = ["vtrocef-250","vtrocef-500"];
const fixtures = [
  ["D", ["drt", "drt-plus"]], ["C", ["cloper","curix-200","curix-oc"]],
  ["drt+", ["drt-plus"]], ["tab drt", ["drt","drt-plus"]], ["th etr", ["etr-th"]],
  ["trt", ["drt","drt-plus"]], ["dtr", ["drt","drt-plus"]], ["DTR PLUS", ["drt-plus"]],
  ["vitro", family], ["vitroc", family], ["500", ["emifurt-500","vtrocef-500"]],
  ...["Vitrocef", "Vtrosef", "Vtrocf", "VTROY CF", "V T R O C E F"].map(q => [q, family]),
  ["vtrocef 250 mg tablets", [family[0]]], ["Vtorcef 500", [family[1]]],
  ["Vitrocef 250", [family[0]]], ["metoron 50", ["metoron-xl-50"]],
  ["lycon capsule", ["lycron-capsules"]], ["molly forte inj", ["molly-forte-injection"]],
  ["molly forte tablet", ["molly-forte-tablets"]], ["DRT plus tablet", ["drt-plus"]],
  ...["", "++!", "zzzzzz", "Vtrosef 520", "Vtrocef 25 mg", "Vtrocef 2.50 mg",
    "Vitrocef 250 ml", "DRT 40mg", "lycron tablet", "a".repeat(500)].map(q => [q, []]),
];
for (const [query, expected] of fixtures) {
  assert.deepEqual(results(query), expected, query);
  checks++;
}
assert.equal(matchBrands(index,"Vtrosef").approximate, true);
assert.equal(matchBrands(index,"Vtrocef").approximate, false);
assert.deepEqual(matchBrands(brandIndex(names.filter(p => !p.slug.startsWith("vtrocef"))), "Vitrocef").matches, []);
console.log(`PASS: ${checks + 3} navbar checks across ${names.length} published products`);
