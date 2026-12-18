import type { Product } from "@/data/products";
import { retailFacts } from "@/data/retailFacts";
import styles from "./RetailFacts.module.css";

export default function RetailFacts({product, compact=false}:{product: Product;compact?:boolean}) {
  const items=retailFacts(product);
  if(!items.length)return null;
  return (
    <dl className={compact?styles.compact:styles.detail} aria-label="Product information">
      {items.map(({key,name,value})=>(
        <div key={key} data-field={key}><dt>{name}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}
