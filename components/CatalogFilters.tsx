"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { productCategoryFilters } from "@/data/productCategories";
import { therapeuticAreas } from "@/data/productMeta";
import type { useCatalogFilters } from "./useCatalogFilters";
import styles from "./Catalog.module.css";

type FilterMenuProps = {
  id: string;
  label: string;
  value: string;
  options: readonly string[];
  onSelect: (value: string) => void;
};

function FilterMenu({ id, label, value, options, onSelect }: FilterMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const active = value !== "All";

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    const list = menu.current;
    const selected = list?.querySelector<HTMLButtonElement>('[aria-checked="true"]');
    if (list && selected) {
      selected.focus({preventScroll:true});
      list.scrollTop = Math.max(0, selected.offsetTop - list.clientHeight / 2 + selected.offsetHeight / 2);
      const top = list.getBoundingClientRect().top;
      const offset = top + list.offsetHeight + 13 - window.innerHeight;
      if (offset > 0) window.scrollBy({top:offset,behavior:"instant"});
    }
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    toggle.current?.focus({preventScroll:true});
  }
  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (!open || !menu.current) return;
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    const items = Array.from(menu.current.querySelectorAll("button"));
    const at = items.indexOf(event.target as HTMLButtonElement);
    const next = {ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1}[event.key];
    if (next == null) return;
    event.preventDefault();
    items[(next + items.length) % items.length].focus();
  }

  return (
    <div className={styles.filter} ref={root} onKeyDown={keyboard}
      onBlur={e=>{if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)}}>
      <button ref={toggle} type="button" className={styles.trigger}
        aria-label={`Filter by ${label.toLowerCase()}, ${value}`} aria-expanded={open}
        aria-haspopup="menu" aria-controls={open ? id : undefined} data-active={active}
        onKeyDown={e=>{if (!open && (e.key==="ArrowDown" || e.key==="ArrowUp")) {e.preventDefault();setOpen(true)}}}
        onClick={()=>setOpen(!open)}>
        <span>{active ? value : label}</span>
        <ChevronDown size={18} aria-hidden/>
      </button>
      {open && (
        <div ref={menu} className={styles.options} id={id} role="menu" aria-label={label}>
          {options.map(item=>(
            <button key={item} type="button" role="menuitemradio" tabIndex={-1}
              aria-checked={item===value}
              onClick={()=>{onSelect(item);close()}}>
              {item==="All" ? "All " + label.toLowerCase() + "s" : item}
              {item===value && <Check size={18} aria-hidden/>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type Props = ReturnType<typeof useCatalogFilters> & {
  idPrefix: string;
  resultCount: number;
  totalCount: number;
  aids: boolean;
};

export default function CatalogFilters({
  query, selectedCategory, selectedTherapeuticArea, replaceFilter, idPrefix, resultCount, totalCount, aids,
}: Props) {
  const search = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(query);
  const pending = useRef<number | undefined>(undefined);
  const cancel = () => {
    window.clearTimeout(pending.current);
    pending.current = undefined;
  };
  useEffect(() => cancel, []);
  useEffect(() => {
    if (pending.current === undefined) setDraft(query);
  }, [query]);
  function commit(value: string) {
    cancel();
    replaceFilter("q", value);
  }
  function apply(value: string) {
    setDraft(value);
    cancel();
    // Reflect each key immediately, but avoid fetching a new set of photos for
    // every partial word. Clear, Enter and leaving the field take effect now.
    if (!value) commit("");
    else pending.current = window.setTimeout(() => commit(value), 160);
  }
  return (
    <div id={idPrefix} className={styles.filters} role="search" aria-label={aids?"Search visual aids":"Search the portfolio"}>
      <div className={styles.search}>
        <Search size={21} strokeWidth={1.9} aria-hidden />
        <input ref={search} type="search" aria-label="Search by brand or composition"
          autoComplete="off" placeholder="Search by brand or composition"
          value={draft} onChange={e=>apply(e.target.value)}
          onBlur={e => {if (pending.current !== undefined) commit(e.currentTarget.value);}}
          onKeyDown={e=>{if(e.key==="Enter") e.currentTarget.blur()}} />
        {draft && <button type="button" aria-label="Clear search" onClick={()=>{apply("");search.current?.focus({preventScroll:true})}}><X size={18}/></button>}
        <span className={styles.status} role="status" aria-live="polite">
          {resultCount === totalCount ? resultCount : `${resultCount} of ${totalCount}`} {aids ? "visual aids" : "products"}
        </span>
      </div>
      <FilterMenu id={idPrefix+"-category"} label="Dosage form" value={selectedCategory}
        options={productCategoryFilters} onSelect={value=>replaceFilter("category",value)} />
      <FilterMenu id={idPrefix+"-therapeutic"} label="Therapeutic area" value={selectedTherapeuticArea}
        options={["All",...therapeuticAreas]} onSelect={value=>replaceFilter("therapeutic",value)} />
    </div>
  );
}
