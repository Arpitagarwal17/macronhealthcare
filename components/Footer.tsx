import Link from "next/link";
import { ArrowUp, ArrowUpRight, Download } from "lucide-react";
import { ContactIcon } from "./ContactIcons";
import {content,companyInfo,documents} from "@/lib/content";
import CurrentYear from "@/components/CurrentYear";
import {headingText} from "./story/Headline";


export default async function Footer(){
  const {brand,visibility:v}=(await content()).site;
  if(!v.footer)return null;
  const company=await companyInfo(),productDownloads=await documents();
  return <footer className="mc-footer">
    <div className="mc-contours" aria-hidden>{Array.from({length:13},(_,i)=><i key={i} style={{inset:i*19}}/>)}</div>
    <div className="mc-boundary" data-nosnippet="">
      <div className="mc-directory">
        <div className="mc-foot-brand">
          {v.footerLogo&&<Link href="/" className="mc-wordmark" aria-label={company.displayName+" home"}>
            <img src={brand.logo} width={1168} height={444} loading="lazy" alt={company.displayName} />
          </Link>}
          <address className="mc-foot-contact">
            {v.footerPhone&&<a href={company.contactLinks.phone.href}>
              <ContactIcon channel="Phone" /><span data-nosnippet="">{company.contactLinks.phone.display}</span>
            </a>}
            {v.footerEmail&&<a href={company.contactLinks.email.href}>
              <ContactIcon channel="Email" /><span data-nosnippet="">{company.contactLinks.email.display}</span>
            </a>}
          </address>
        </div>
        {(v.footerAbout||v.footerLeadership&&v.leadership||v.footerCompany||v.footerContact)&&<nav aria-label="Company">
          <h2>{headingText(brand.company)}</h2>
          {v.footerAbout&&<Link href="/about">{brand.about}</Link>}
          {v.footerLeadership&&v.leadership&&<Link href="/about#leadership">{brand.leadership}</Link>}
          {v.footerCompany&&<Link href="/company-info">{brand.info}</Link>}
          {v.footerContact&&<Link href="/contact">{brand.contact}</Link>}
        </nav>}
        {(v.footerProducts||v.footerVisual&&v.aid||v.cardPDF||v.mrpPDF)&&<nav aria-label="Resources">
          <h2>{headingText(brand.resources)}</h2>
          {v.footerProducts&&<Link href="/product-portfolio">{brand.products==="Products"?"Product Portfolio":brand.products}</Link>}
          {v.footerVisual&&v.aid&&<Link href="/doctor-presentation">{brand.visual}</Link>}
          {v.cardPDF&&<a href={productDownloads.productCard.href} download={productDownloads.productCard.fileName}>
            {productDownloads.productCard.label} <Download aria-hidden size={15}/>
          </a>}
          {v.mrpPDF&&<a href={productDownloads.productList.href} target="_blank" rel="noopener noreferrer">
            {productDownloads.productList.label} <ArrowUpRight aria-hidden size={15}/>
          </a>}
        </nav>}
        {v.backTop&&<a href="#top" className="mc-back" aria-label="Back to top" title="Back to top"><ArrowUp size={21}/></a>}
      </div>
      {(v.copyright||v.footerPrivacy||v.footerTerms||v.footerCookies)&&<div className="mc-legal">
        {v.copyright&&<span>© <CurrentYear/> {company.displayName}</span>}
        <nav aria-label="Policies">
          {v.footerPrivacy&&<Link href="/privacy-policy">{brand.privacy}</Link>}
          {v.footerTerms&&<Link href="/terms-and-conditions">{brand.terms}</Link>}
          {v.footerCookies&&<Link href="/cookie-policy">{brand.cookies}</Link>}
        </nav>
      </div>}
    </div>
  </footer>
}
