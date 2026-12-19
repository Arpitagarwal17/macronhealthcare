import { thumbnailSet, thumbnailUrl } from "@/data/productUrls";
import { homeSrcSet } from "@/lib/homeImages";
import type { Product } from "@/data/products";
import { useWebsite } from "./WebsiteSettings";
import { Title } from "./story/Headline";
import type { CatalogMode } from "./CatalogSearchBoundary";
import CatalogDocuments from "./CatalogDocuments";
import styles from "./CatalogHeader.module.css";

export default function CatalogHeader({ current, products }: { current: CatalogMode; products: Product[] }) {
  const {company, catalogue:c,visibility:v}=useWebsite();
  const keys=["lycron-cap","macron-oil-60-ml","heptamac"];
  const usable=products.filter(p=>p.visualAidImage||p.productImages?.length);
  const first=keys.flatMap(slug=>usable.filter(p=>p.slug===slug));
  const covers=[...first,...usable.filter(p=>!keys.includes(p.slug))].slice(0,3);
  const useCover=c.image!=="/care/stage0.webp" || (first.length===3 && first.every(p=>!p.hidden?.name&&p.productImages?.[0]?.src.startsWith("/product-photos/")));
  const portfolio = current === "portfolio";
  return (
    <header className={styles.mast}>
      <div className={styles.contours} aria-hidden />
      <div className={`mc-boundary ${styles.frame}`}>
        <div className={styles.headline}>
          <p className={styles.eyebrow}>{company.name}</p>
          <h1><Title text={portfolio ? c.portfolioTitle : c.visualTitle}/></h1>
        </div>
        <div className={styles.tools}>
          {portfolio ? <CatalogDocuments /> : v.slideIntro && (
            <p className={styles.description}>{c.visualIntro}</p>
          )}
        </div>
        <div aria-hidden className={styles.visual}>
          {(portfolio?v.cover:v.slidesCover) && (portfolio && useCover ? (
            <img className={styles.products} src={c.image} srcSet={homeSrcSet(c.image)}
              sizes="(max-width:640px) 48vw, (max-width:1280px) 43vw, 550px"
              alt="" width={1680} height={840} fetchPriority="high" />
          ) : (
            <div className={styles.deck}>
              {covers.map(p => {
                const src = thumbnailUrl(p, !portfolio || !p.productImages?.length);
                return <img key={p.slug} src={src} srcSet={thumbnailSet(src)}
                  sizes="(max-width:640px) 32vw, (max-width:950px) 27vw, (max-width:1350px) 23vw, 320px" fetchPriority="low"
                  alt="" width={800} height={450} />;
              })}
            </div>
          ))}
        </div>
      </div>
    </header>
  );
}
