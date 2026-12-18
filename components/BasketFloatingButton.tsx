import Link from "next/link";
import { ArrowRight, Layers3 } from "lucide-react";
import styles from "./Catalog.module.css";

export default function BasketFloatingButton({ count }: { count: number }) {
  if (!count) return null;
  return (
    <div className={`mc-basket-float ${styles.selection}`}>
      <Link href="/basket" aria-label={`Open presentation basket with ${count} selected products`}>
        <Layers3 size={19} aria-hidden /> <span aria-live="polite">{count} selected</span>
        <i aria-hidden /> View basket <ArrowRight size={18} aria-hidden />
      </Link>
    </div>
  );
}