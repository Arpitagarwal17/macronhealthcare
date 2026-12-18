import Link from "next/link";
import { ArrowRight, ArrowDown } from "lucide-react";
import type { Site } from "@/lib/content";
import Headline from "./Headline";

type Props = {
  config: Site["hero"];
  name: string;
  visibility: Site["visibility"];
  hasBrands: boolean;
};

export default function Hero({config:c, name, visibility:v, hasBrands}: Props) {
  const family = c.image === "/care/family-2560.webp";
  return (
    <section className="pc-hero" aria-label={name} id="welcome">
      <picture className="pc-family-picture">
        {family && <source media="(max-width:640px)" srcSet="/care/family-1640.webp" />}
        <img fetchPriority="high" src={c.image} alt={c.alt}
          srcSet={family ? "/care/family-1640.webp 1640w, /care/family-2560.webp 2560w" : undefined}
          sizes="(max-width:1100px) 155vw,100vw" />
      </picture>
      <div className="mc-boundary pc-first">
        <div className="pc-first-copy">
          <p className="pc-kicker">{name}</p>
          <h1><Headline text={c.headline} /></h1>
          {v.intro && <p className="pc-lede">{c.intro}</p>}
          {v.cta && <Link className="pc-cta" href={c.link}>{c.cta} <ArrowRight size={19} /></Link>}
        </div>
      </div>
      <a className="pc-glass pc-down" href={hasBrands ? "#brands" : v.categories ? "#portfolio" : "/product-portfolio"}
        aria-label={hasBrands ? "Scroll to featured brands" : "View product portfolio"}>
        <ArrowDown size={20} />
      </a>
    </section>
  );
}
