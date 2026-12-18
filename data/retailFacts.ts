import type { Product } from "./products";

const rupees = new Intl.NumberFormat("en-IN",{
  style:"currency", currency:"INR", minimumFractionDigits:2, maximumFractionDigits:2,
});

export function retailFacts({retail}: Product) {
  const facts: {key:string;name:string;value:string}[]=[];
  if (retail?.mrp) facts.push({key:"mrp", name:"MRP", value:rupees.format(Number(retail.mrp))});
  if (retail?.packSize) facts.push({key:"packSize", name:"Pack size", value:retail.packSize});
  if (retail?.gst) facts.push({key:"gst", name:"GST", value:retail.gst+"%"});
  return facts;
}
