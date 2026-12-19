import Link from "next/link";
import { ArrowRight, ArrowDown } from "lucide-react";
import type { Site } from "@/lib/content";
import Headline from "./Headline";

// The phone source excludes only the parts outside the portrait CSS frame.
const phone = "(max-width:640px) and (min-height:606px) and (max-aspect-ratio:3/5)";
const phoneImage = "/care/family-portrait.avif";

type Props = {
  config: Site["hero"];
  name: string;
  visibility: Site["visibility"];
  hasBrands: boolean;
};

export default function Hero({config:c, name, visibility:v, hasBrands}: Props) {
  const family = c.image === "/care/family-2560.webp";
  const sources = family ? "/care/family-1640.webp 1640w, /care/family-2560.webp 2560w" : undefined;
  const sizes = "(max-width:1100px) 155vw,100vw";
  return (
    <section className="pc-hero" aria-label={name} id="welcome">
      {family ? <>
        <link rel="preload" as="image" fetchPriority="high" media={phone} type="image/avif" href={phoneImage} />
        <link rel="preload" as="image" fetchPriority="high" media="(max-width:640px) and ((height < 606px) or (aspect-ratio > 3/5))" href="/care/family-1640.webp" />
        <link rel="preload" as="image" fetchPriority="high" media="(width > 640px)" imageSrcSet={sources} imageSizes={sizes} />
      </> : <link rel="preload" as="image" fetchPriority="high" href={c.image} />}
      <picture className="pc-family-picture">
        {family && <source media={phone} type="image/avif" srcSet={phoneImage} />}
        {family && <source media="(max-width:640px)" srcSet="/care/family-1640.webp" />}
        <img fetchPriority="high" src={c.image} alt={c.alt}
          srcSet={sources} sizes={sizes} />
      </picture>
      <div className="mc-boundary pc-first">
        <div className="pc-first-copy">
          <p className="pc-kicker">{name}</p>
          <h1><Headline text={c.headline} /></h1>
          {v.intro && <p className="pc-lede">{c.intro}</p>}
          {v.cta && <Link className="pc-cta" prefetch={false} href={c.link}>{c.cta} <ArrowRight size={19} /></Link>}
        </div>
      </div>
      <Link className="pc-glass pc-down" prefetch={false} href={hasBrands ? "#brands" : v.categories ? "#portfolio" : "/product-portfolio"}
        aria-label={hasBrands ? "Scroll to featured brands" : "View product portfolio"}>
        <ArrowDown size={20} />
      </Link>
    </section>
  );
}
