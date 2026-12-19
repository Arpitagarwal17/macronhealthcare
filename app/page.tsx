import { content } from "@/lib/content";
import { thumbnailUrl } from "@/data/productUrls";
import { homeSrcSet } from "@/lib/homeImages";
import { headingText, Title } from "@/components/story/Headline";
import { pageMetadata, PageSchema } from "@/lib/pageMetadata";
import Link from "next/link";
import {ArrowRight,ArrowUpRight} from "lucide-react";
import Hero from "@/components/story/Hero";
import FeaturedBrands from "@/components/story/FeaturedBrands";
import SharedCare from "@/components/story/SharedCare";
import CompanyPresence from "@/components/CompanyPresence";
import Motion from "@/components/story/Motion";
import NearPicture from "@/components/story/NearPicture";
import {getProductCategory, productCategories, type ProductCategory} from "@/data/productCategories";
import type {Product} from "@/data/products";
import categoryPicks from "@/data/homeCategoryPicks.json";
import "@/components/story/care.css";

function categoryImage(name: ProductCategory, configured: string, selected: string, products: Product[]) {
  // Only the built-in illustrations are automatic. Preserve the editor's uploads.
  if (!configured.startsWith("/care/")) return configured;
  const available = products.filter(p =>
    p.productImages?.length && !p.hidden?.name && !p.hidden?.category &&
    (p.category ?? getProductCategory(p.dosageForm)) === name
  );
  const product = available.find(p => p.slug === selected) ?? available.find(p => p.slug === categoryPicks[name]) ?? available[0];
  return product ? thumbnailUrl(product, false) : configured;
}

function PortfolioLink({label}: {label: string}) {
  return (
    <Link prefetch={false} className="pc-product-link" href="/product-portfolio">
      <span>{label}</span>
      <ArrowRight aria-hidden="true" size={21} />
    </Link>
  );
}

export function generateMetadata() {
  return pageMetadata("home");
}

export default async function HomePage(){
  const {site:{home,hero,company,categories,presence,visibility:v},products}=(await content());
  const featured=[hero.featuredA,hero.featuredB,hero.featuredC].flatMap(slug=>{
    const p=products.find(p=>p.slug===slug);
    return p&&(p.productImages?.length||p.visualAidImage)?[{slug:p.slug,brand:p.brandName,src:thumbnailUrl(p,!p.productImages?.length)}]:[];
  });
  const models=hero.mode==="models" && ["heptamac","lycron-cap","macron-oil-60-ml"].every(id=>products.some(p=>p.slug===id&&!p.hidden?.photo&&!p.hidden?.name));
  const showBrands=hero.showBrands && (models || featured.length>0);
  return <div className="care">
      <PageSchema page="home" />
    <Motion/>
    {v.hero?<Hero config={hero} name={company.name} visibility={v} hasBrands={showBrands}/>:<h1 className="sr-only">{company.name}</h1>}
    {showBrands && <FeaturedBrands heading={hero.brandTitle} featured={featured} models={models}>
      <PortfolioLink label={hero.view} />
    </FeaturedBrands>}
    {v.categories && <section className="pc-catalog pc-pad" aria-labelledby="portfolio-title" id="portfolio">
      <div className="mc-boundary">
        <h2 id="portfolio-title" className="pc-display pc-section-head" data-rise>{headingText(categories.heading)}</h2>
        <nav className="pc-grid" aria-label="Product categories">
          {productCategories.map((name, i) => {
            const configured = categories[`image${i}` as keyof typeof categories];
            const src = categoryImage(name, configured, categories[`product${i}` as keyof typeof categories], products);
            const variants = src.startsWith("/catalog/photos/") ? homeSrcSet(src) : undefined;
            // The two bottle photos fill their tile using object-fit:cover.
            const cover = src === "/catalog/photos/mactuss.webp" || src === "/catalog/photos/macroncef-50.webp";
            const sizes = cover
              ? "(max-width:700px) 52vw, (max-width:1110px) 25vw, (max-width:1526px) 23vw, 345px"
              : "auto, (max-width:700px) 45vw, (max-width:1110px) 22vw, (max-width:1526px) 21vw, 312px";
            return (
              <div key={name} data-rise className="pc-category" style={{transitionDelay:(i%4)*62+"ms"}}>
                <Link prefetch={false} href={"/product-portfolio?category="+encodeURIComponent(name)}>
                  <NearPicture>
                    {variants && <source type="image/avif" srcSet={variants} sizes={sizes}/>}
                    <img src={src} loading="lazy" decoding="async" fetchPriority="low" alt="" width={800} height={450}/>
                  </NearPicture>
                  <h3>{name}</h3><ArrowUpRight size={18} aria-hidden/>
                </Link>
              </div>
            );
          })}
        </nav>
        <div className="pc-product-nav" data-rise>
          <PortfolioLink label={categories.link} />
        </div>
      </div>
    </section>}
    {home.showAbout && <section id="about-us" className="pc-brief mc-boundary pc-pad" aria-labelledby="our-work">
      <div className="pc-photo" data-rise>
        <NearPicture>
          <img src={home.aboutImage} alt={home.aboutAlt} srcSet={homeSrcSet(home.aboutImage)}
            sizes="(max-width:840px) 96vw, (max-width:1100px) 54vw, (max-width:1526px) 44vw, 666px"
            loading="lazy" decoding="async" fetchPriority="low" width={1536} height={1024}/>
        </NearPicture>
      </div>
      <div className="pc-brief-copy" data-rise>
        <p className="pc-kicker">About us</p>
        <h2 className="pc-display" id="our-work"><Title text={home.aboutTitle}/></h2>
        <p className="pc-body">{home.aboutCopy}</p>
        <Link className="pc-textlink" href="/about">{home.aboutLink} <ArrowRight size={19}/></Link>
      </div>
    </section>}
    {presence.showPresence && <section id="our-presence" className="pc-presence" aria-labelledby="presence-title">
      <h2 id="presence-title" className="mc-boundary pc-stage-heading" data-rise>
        {v.footerCompany ? <Link href="/company-info" prefetch={false} className="pc-presence-link"
          aria-label={presence.heading+" — Company Information"}><Title text={presence.heading} /></Link>
          : <Title text={presence.heading} />}
      </h2>
      <div className="pc-presence-map" data-rise>
        <CompanyPresence settings={presence} coverage={presence.coverage} loading="lazy" />
      </div>
    </section>}
    {home.showCare && <SharedCare />}
  </div>
}
