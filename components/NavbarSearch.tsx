"use client";

import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// The server supplies only public names, forms and canonical slugs.
export type SearchProduct = { name: string; form: string; slug: string };

const normalize = (value: string) =>
  value.toLowerCase().replace(/\+/g, "plus").replace(/[^\p{L}\p{N}]+/gu, "");

function suggestions(products: SearchProduct[], query: string) {
  const key = normalize(query);
  if (!key) return [];
  const prefix = products.filter(product => normalize(product.name).startsWith(key));
  if (prefix.length || key.length === 1) return prefix;
  return products.filter(product =>
    normalize(product.name).includes(key) || normalize(product.slug).includes(key)
  );
}

type Props = { products: SearchProduct[]; open: boolean; close: () => void };

export default function NavbarSearch({ products, open, close }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState("");
  const [active, setActive] = useState(-1);
  const [dismissed, setDismissed] = useState(false);
  const matches = open && !dismissed ? suggestions(products, value) : [];
  const expanded = matches.length > 0;
  const selected = matches[active];

  function change(text: string) {
    setValue(text);
    setActive(-1);
    setDismissed(false);
    if (list.current) list.current.scrollTop = 0;
  }

  useEffect(() => {
    if (open) {
      change("");
      input.current?.focus({ preventScroll: true });
    }
  }, [open]);

  // Leave room for the on-screen keyboard without moving the header.
  useEffect(() => {
    const viewport = window.visualViewport;
    const menu = list.current;
    if (!expanded || !viewport || !menu) return;
    const fit = () => {
      const space = viewport.height + viewport.offsetTop - menu.getBoundingClientRect().top - 12;
      menu.style.setProperty("--available", Math.max(52, space) + "px");
    };
    fit();
    viewport.addEventListener("resize", fit);
    return () => viewport.removeEventListener("resize", fit);
  }, [expanded]);

  useEffect(() => {
    if (selected) list.current?.children[active]?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [active, selected]);

  function keyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      setDismissed(true);
      setActive(-1);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const count = dismissed ? suggestions(products, value).length : matches.length;
      if (!count) return;
      event.preventDefault();
      setDismissed(false);
      setActive(event.key === "ArrowDown" ? (active + 1) % count : active <= 0 ? count - 1 : active - 1);
    } else if (event.key === "Enter" && selected) {
      event.preventDefault();
      list.current?.querySelector<HTMLAnchorElement>('[aria-selected="true"]')?.click();
    }
  }

  return (
    <form id="product-search" role="search" aria-label="Navbar product search" hidden={!open} action="/product-portfolio"
      method="get" onSubmit={close} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDismissed(true);
      }}>
      <Search size={18} aria-hidden="true" />
      <input ref={input} autoComplete="off" type="search" enterKeyHint="search" name="q"
        placeholder="Search products" aria-label="Search products by name or composition" required
        role="combobox" aria-autocomplete="list" aria-expanded={expanded}
        aria-controls="nav-product-matches"
        aria-activedescendant={selected ? "nav-match-" + selected.slug : undefined}
        value={value} onChange={event => change(event.target.value)}
        onFocus={() => setDismissed(false)} onClick={() => setDismissed(false)}
        onKeyDown={keyDown} />
      <button className="mc-icon" aria-label="Show results" type="submit">
        <ArrowRight aria-hidden size={19} />
      </button>
      <div id="nav-product-matches" className="mc-suggestions" ref={list} role="listbox"
        aria-label="Product suggestions" hidden={!expanded}>
        {matches.map(({ name, form, slug }, index) => (
          <Link key={slug} id={"nav-match-" + slug} href={"/product-portfolio/" + slug}
            prefetch={false} role="option" tabIndex={-1} aria-selected={index === active}
            onMouseDown={event => event.preventDefault()} onClick={close}>
            <span><strong>{name}</strong>{form && <small>{form}</small>}</span>
            <ArrowRight size={16} aria-hidden />
          </Link>
        ))}
      </div>
    </form>
  );
}
