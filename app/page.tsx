import { content } from "@/lib/content";
import { thumbnailUrl } from "@/data/productUrls";
import { headingText, Title } from "@/components/story/Headline";
import type { Metadata } from "next";
import Link from "next/link";
import {ArrowRight,ArrowUpRight} from "lucide-react";
import Hero from "@/components/story/Hero";
import FeaturedBrands from "@/components/story/FeaturedBrands";
import SharedCare from "@/components/story/SharedCare";
import Motion from "@/components/story/Motion";
import {getProductCategory, productCategories, type ProductCategory} from "@/data/productCategories";
import type {Product} from "@/data/products";
import "@/components/story/care.css";

const categoryPicks: Record<ProductCategory, string> = {
  Tablets: "vtrocef-500",
  Capsules: "lycron-cap",
  Syrups: "mactuss",
  "Dry Syrups": "macroncef-50",
  Drops: "ferronica-drop",
  Injections: "m-trox-1500-sb",
  "Powders & Others": "ppday",
};

function categoryImage(name: ProductCategory, configured: string, products: Product[]) {
  // Only the built-in illustrations are automatic. Preserve the editor's uploads.
  if (!configured.startsWith("/care/")) return configured;
  const available = products.filter(p =>
    p.productImages?.length && !p.hidden?.name && !p.hidden?.category &&
    (p.category ?? getProductCategory(p.dosageForm)) === name
  );
  const product = available.find(p => p.slug === categoryPicks[name]) ?? available[0];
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

export async function generateMetadata(): Promise<Metadata> {
  const {hero}=(await content()).site;
  return {
    title:{absolute:hero.title}, description:hero.description, alternates:{canonical:"/"},
    openGraph:{url:"/",title:hero.title,description:hero.description,locale:"en_IN",type:"website"},
  };
}
export default async function HomePage(){
  const {site:{home,hero,company,categories,visibility:v},products}=(await content());
  const featured=[hero.featuredA,hero.featuredB,hero.featuredC].flatMap(slug=>{
    const p=products.find(p=>p.slug===slug);
    return p&&(p.productImages?.length||p.visualAidImage)?[{slug:p.slug,brand:p.brandName,src:thumbnailUrl(p,!p.productImages?.length)}]:[];
  });
  const models=hero.mode==="models" && ["heptamac","lycron-cap","macron-oil-60-ml"].every(id=>products.some(p=>p.slug===id&&!p.hidden?.photo&&!p.hidden?.name));
  const showBrands=hero.showBrands && (models || featured.length>0);
  return <div className="care">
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
            const src = categoryImage(name, configured, products);
            return (
              <div key={name} data-rise className="pc-category" style={{transitionDelay:(i%4)*62+"ms"}}>
                <Link prefetch={false} href={"/product-portfolio?category="+encodeURIComponent(name)}>
                  <img src={src} loading="lazy" decoding="async" alt="" width={800} height={450}/>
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
    {home.showAbout && <section className="pc-brief mc-boundary pc-pad" aria-labelledby="our-work">
      <div className="pc-photo" data-rise>
        <img src={home.aboutImage} alt={home.aboutAlt} loading="lazy" width={1536} height={1024}/>
      </div>
      <div className="pc-brief-copy" data-rise>
        <p className="pc-kicker">About us</p>
        <h2 className="pc-display" id="our-work"><Title text={home.aboutTitle}/></h2>
        <p className="pc-body">{home.aboutCopy}</p>
        <Link className="pc-textlink" href="/about">{home.aboutLink} <ArrowRight size={19}/></Link>
      </div>
    </section>}
    {home.showCare && <SharedCare />}
  </div>
}
