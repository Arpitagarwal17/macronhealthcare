import type { Product } from "@/data/products";

export const therapeuticAreas = [
  "Pain & Inflammation",
  "Antibiotics",
  "Gastro & Liver",
  "Neuro-Psychiatry",
  "Vitamins & Supplements",
  "Ayurvedic",
  "Respiratory & Allergy",
  "Cardiovascular",
] as const;

export type TherapeuticArea = (typeof therapeuticAreas)[number];

const therapeuticAreaBySlug: Record<string, TherapeuticArea> = {
  apcon: "Gastro & Liver",
  cloper: "Neuro-Psychiatry",
  "curix-200": "Antibiotics",
  "curix-oc": "Antibiotics",
  drt: "Pain & Inflammation",
  "drt-plus": "Pain & Inflammation",
  "ecitron-plus": "Neuro-Psychiatry",
  "emifurt-500": "Antibiotics",
  "etr-90": "Pain & Inflammation",
  "etr-120": "Pain & Inflammation",
  "etr-plus": "Pain & Inflammation",
  "etr-th": "Pain & Inflammation",
  "ferronica-drop": "Vitamins & Supplements",
  "ferronica-syrup": "Vitamins & Supplements",
  "flt-20": "Neuro-Psychiatry",
  "furakast-l": "Respiratory & Allergy",
  "gabonza-m": "Neuro-Psychiatry",
  heptamac: "Ayurvedic",
  "lycron-cap": "Vitamins & Supplements",
  "lycron-syrup": "Vitamins & Supplements",
  "m-trox-1500-sb": "Antibiotics",
  "maclo-p": "Pain & Inflammation",
  "maclo-th": "Pain & Inflammation",
  "maclodase-p": "Pain & Inflammation",
  "macrifa-400": "Antibiotics",
  "macron-cv-457": "Antibiotics",
  "macron-cv-625": "Antibiotics",
  "macron-oil-60-ml": "Ayurvedic",
  "macron-pro": "Vitamins & Supplements",
  macroncal: "Vitamins & Supplements",
  "macroncal-drop": "Vitamins & Supplements",
  "macroncef-200": "Antibiotics",
  "macroncef-50": "Antibiotics",
  "macronliv-300": "Gastro & Liver",
  mactuss: "Respiratory & Allergy",
  "metoron-xl-25": "Cardiovascular",
  "metoron-xl-50": "Cardiovascular",
  "molly-forte-injection": "Vitamins & Supplements",
  "molly-forte-tablet": "Vitamins & Supplements",
  myflez: "Pain & Inflammation",
  "myorab-dsr": "Gastro & Liver",
  myotral: "Vitamins & Supplements",
  "myotral-k27": "Vitamins & Supplements",
  "nimtek-p": "Pain & Inflammation",
  "nucis-plus": "Pain & Inflammation",
  ppday: "Vitamins & Supplements",
  "ppzol-dsr": "Gastro & Liver",
  "propra-az": "Neuro-Psychiatry",
  "rabiday-dsr": "Gastro & Liver",
  "rabron-d": "Gastro & Liver",
  "rabron-dsr": "Gastro & Liver",
  "ravista-m": "Neuro-Psychiatry",
  turpiron: "Ayurvedic",
  "vertitop-16": "Neuro-Psychiatry",
  "vitabank-tablets": "Vitamins & Supplements",
  "vtrocef-250": "Antibiotics",
  "vtrocef-500": "Antibiotics",
  walex: "Pain & Inflammation",
  "walex-p": "Pain & Inflammation",
  zymopan: "Gastro & Liver",
};


export function getTherapeuticArea(product: Product): TherapeuticArea {
  return product.area ?? therapeuticAreaBySlug[product.slug] ?? "Vitamins & Supplements";
}

// Keep alternate strengths discoverable from the corresponding brand pages.
function brandFamily(product: Product): string {
  if (product.hidden?.name) return "";
  const [first,second] = product.brandName.toLowerCase().split(/[\s-]+/);
  return first === "macron" ? [first,second].join("-") : first;
}

export function getRelatedProducts(product: Product, products: Product[]) {
  if (product.hidden?.area || product.hidden?.related) return [];
  const area = getTherapeuticArea(product);
  const family = brandFamily(product);
  const sibling = (item:Product) => Number(!!family && brandFamily(item) === family);
  return products.filter(item => item.slug !== product.slug && !item.hidden?.area && getTherapeuticArea(item) === area)
    .sort((a,b) => sibling(b) - sibling(a) || a.brandName.localeCompare(b.brandName, "en", {numeric:true}))
    .slice(0,4);
}

export function getProductPackSize(product: Product): string | null {
  return product.retail?.packSize ?? null;
}

export function splitComposition(composition: string) {
  return composition
    .split(/\s+\+\s+/)
    .map((ingredient) => ingredient.trim())
    .filter(Boolean);
}

export function getProductDisplayName(product: Product) {
  return product.brandName.toLowerCase().includes(product.dosageForm.toLowerCase())
    ? product.brandName
    : `${product.brandName} ${product.dosageForm}`;
}

export function getProductImageAlt(product: Product, visualAid = true) {
  const name = getProductDisplayName(product);
  return visualAid ? `${name} visual aid` : product.productImages?.[0]?.label || `${name} product photo`;
}
