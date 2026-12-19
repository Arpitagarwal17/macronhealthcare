import { COMPANY_SOCIAL_IMAGE } from "@/data/seo";
import type {Metadata} from "next";
import Link from "next/link";
import {ArrowDown} from "lucide-react";
import {companyInfo,content} from "@/lib/content";
import Headline,{headingText,Title} from "@/components/story/Headline";
import NearPicture from "@/components/story/NearPicture";
import Motion from "@/components/story/Motion";
import Principles from "@/components/story/Principles";
import "@/components/story/care.css";

export async function generateMetadata(): Promise<Metadata> {
  const {about,company}=(await content()).site;
  return {title:"About Us", description:about.description,alternates:{canonical:"/about"},
    openGraph:{url:"/about",title:"About Us | "+company.name,description:about.description,images:[COMPANY_SOCIAL_IMAGE]}};
}
export default async function AboutUs(){
  const company=await companyInfo(), {about,principles,company:c,visibility:v}=(await content()).site;
  return <div className="care">
    <Motion/>
    {v.aboutHero?<section className="pc-about-hero" aria-labelledby="company-name">
      <picture className="pc-about-img">
        <img src={about.image} srcSet={about.image==="/care/operations-2560.webp"?"/care/operations-1640.webp 1640w, /care/operations-2560.webp 2560w":undefined} sizes="(max-width:860px) 170vw,100vw" fetchPriority="high" alt={about.alt}/>
      </picture>
      <div className="mc-boundary pc-first">
        <div className="pc-first-copy">
          <p className="pc-kicker">About us</p>
          <h1 id="company-name"><Headline text={about.headline}/></h1>
          <p className="pc-lede">{about.intro}</p>
        </div>
      </div>
      {v.story&&<div className="mc-boundary pc-about-next"><Link className="pc-glass pc-down" aria-label="Continue to our story" prefetch={false} href="#story"><ArrowDown size={21}/></Link></div>}
    </section>:<h1 className="sr-only">{c.name}</h1>}
    {v.story&&<section id="story" className="pc-history" aria-labelledby="history-name">
      <div className="mc-boundary pc-history-copy" data-rise>
        <div>
          <p className="pc-kicker">Our story</p>
          <h2 id="history-name" className="pc-display"><Title text={about.historyTitle} end={2}/></h2>
        </div>
        <p className="pc-body">{about.history}</p>
      </div>
    </section>}
    {(v.mission||v.vision||v.values)&&<Principles config={principles}/>}
    {v.leadership&&<section className="mc-boundary pc-board pc-pad" aria-labelledby="leadership-label" id="leadership">
      <div className="pc-person" data-rise>
        {v.portrait&&<div className="pc-portrait"><NearPicture><img loading="lazy" decoding="async" src={about.portrait} width={1080} height={1350} alt={company.director}/></NearPicture></div>}
        <div>
          <p className="pc-kicker">Leadership</p>
          <h2 id="leadership-label">{headingText(company.director)}</h2><p className="pc-body">{about.role}</p>
        </div>
      </div>
      <div className="pc-director-note" data-rise>
        <h3>A Message from the <em>Director</em></h3>
        <blockquote className="pc-body">
          <p>&ldquo;Since 1999, our journey at Macron Health Care has been guided by a simple belief that every family deserves access to quality medicines they can trust.</p>
          <p>I am grateful to the healthcare professionals, business partners and our dedicated team who have been part of this journey. As we move forward, my commitment remains to uphold the highest standards of quality, integrity and service, while keeping the well-being of every patient at the heart of our work.&rdquo;</p>
        </blockquote>
      </div>
    </section>}
  </div>
}
