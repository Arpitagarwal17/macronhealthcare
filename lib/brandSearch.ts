// Only index the public records that the header already receives.
export type SearchProduct = { name: string; form: string; slug: string };

export const searchKey = (text: string) =>
  text.toLowerCase().replace(/\+/g, "plus").replace(/[^\p{L}\p{N}]+/gu, "");

const digits = (key: string) => key.match(/\d+/g)?.join(",") || "";

export function brandIndex(products: SearchProduct[]) {
  return products.map(product => {
    const name = searchKey(product.name);
    const slug = searchKey(product.slug);
    const keys = new Set([name, slug, name.replace(/\d+/g, "")]);
    // Allow searches for a family without the strength or suffix, e.g.
    // "Vtrocef", and a brand with its number but no infix, e.g. "Metoron 50".
    const [base] = product.name.split(/[\s-]+/);
    const number = name.match(/\d+$/)?.[0];
    if (base.length >= 3) {
      keys.add(searchKey(base));
      if (number) keys.add(searchKey(base) + number);
    }
    return { product, name, slug, keys: [...keys], form: searchKey(product.form), number: digits(name) || digits(slug) };
  });
}

// Bounded edit distance including one swapped pair of adjacent letters.
// Reuse three rows and abandon a comparison as soon as it cannot match.
function distance(a: string, b: string, limit: number) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let older = new Uint8Array(b.length + 1);
  let prev = new Uint8Array(b.length + 1);
  let row = new Uint8Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let best = row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      let cost = Math.min(prev[j]+1, row[j-1]+1, prev[j-1]+Number(a[i-1] !== b[j-1]));
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) {
        cost = Math.min(cost, older[j-2]+1);
      }
      row[j] = cost;
      best = Math.min(best, cost);
    }
    if (best > limit) return limit + 1;
    [older, prev, row] = [prev, row, older];
  }
  return prev[b.length];
}

const forms: Record<string,string> = {
  tab: "tablet", tablet: "tablet", cap: "capsule", capsule: "capsule",
  inj: "injection", injection: "injection", drop: "drop", syp: "syrup",
  syrup: "syrup", powder: "powder", suspension: "suspension",
};

export function matchBrands(index: ReturnType<typeof brandIndex>, query: string) {
  const empty = { matches: [] as SearchProduct[], approximate: false };
  if (!query.trim() || query.length > 100) return empty;
  // Never turn a decimal strength into a different number by removing its dot.
  if (/\d[.,]\d/.test(query)) return empty;
  const words = query.trim().toLowerCase().replace(/(\d)\s*mg\b/g, "$1").split(/\s+/);
  const full = searchKey(words.join(""));
  const complete = index.filter(item => item.form && item.name + item.form === full);
  if (complete.length) {
    return { matches: complete.map(item => item.product), approximate: false };
  }
  const formAt = words.length > 1 ? words.findIndex(word => Object.hasOwn(forms, word.replace(/s$/, ""))) : -1;
  const form = formAt < 0 ? "" : forms[words.splice(formAt, 1)[0].replace(/s$/, "")];
  const key = searchKey(words.join(""));
  if (!key) return empty;
  const numbers = digits(key);
  const entries = index.filter(item => (!form || item.form.includes(form)) &&
    (!numbers || item.number === numbers));
  const prefix = entries.filter(item => item.name.startsWith(key));
  if (prefix.length || key.length === 1) {
    return { matches: prefix.map(item => item.product), approximate: false };
  }
  const reverse = words.length === 2 && !numbers ? searchKey(words[1] + words[0]) : "";
  // A short acronym must not straddle a hyphen in an unrelated name.
  const literal = entries.filter(item => item.name === reverse || (key.length <= 3
    ? item.product.name.toLowerCase().includes(key) || item.product.slug.includes(key)
    : item.name.includes(key) || item.slug.includes(key)));
  if (literal.length) return { matches: literal.map(item => item.product), approximate: false };

  const letters = key.replace(/\d/g, "").length;
  if (letters < 2 || key.length > 48 || /\d\s*(mcg|ml|g|iu)\b/i.test(query)) return empty;
  let best = letters >= 7 ? 2 : 1;
  const matches: SearchProduct[] = [];
  for (const { product, keys } of entries) {
    let score = best + 1;
    for (const candidate of keys) {
      // No edit, omission or substitution of a supplied strength.
      if (digits(candidate) !== numbers) continue;
      if (letters === 2 && !numbers && key[0] !== candidate[0]) continue;
      score = Math.min(score, distance(key, candidate, best));
      // Keep suggestions available as a misspelled prefix is being typed.
      if (best && !numbers && key.length >= 5 && candidate.length > key.length &&
          distance(key, candidate.slice(0, key.length - 1), 1) === 1) {
        score = Math.min(score, 1);
      }
      if (!score) break;
    }
    if (score > best) continue;
    if (score < best) matches.length = 0;
    matches.push(product);
    best = score;
  }
  // On tied edits, prefer brands that start with the letter the user typed.
  const sameInitial = matches.filter(p => searchKey(p.name)[0] === key[0]);
  return { matches: sameInitial.length ? sameInitial : matches, approximate: matches.length > 0 && best > 0 };
}
