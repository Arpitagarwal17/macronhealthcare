import {content} from "@/lib/content";
import {homeSrcSet} from "@/lib/homeImages";
import NearPicture from "./NearPicture";
import {headingText,Title} from "./Headline";
import Link from "next/link";
import {ArrowUpRight, HeartHandshake, ShieldCheck, Stethoscope} from "lucide-react";
import styles from "./SharedCare.module.css";

export default async function SharedCare() {
  const {home:c,visibility:v}=(await content()).site;
  const commitments = [
    {Icon: HeartHandshake,title:c.careOne,copy:c.careOneText},
    {Icon: Stethoscope,title:c.careTwo,copy:c.careTwoText},
    {Icon: ShieldCheck,title:c.careThree,copy:c.careThreeText}
  ];
  return (
    <section className={styles.section} id="patients-and-doctors" aria-labelledby="care-title">
      <div className={`pc-pad mc-boundary ${styles.layout}`}>
        <figure className={styles.photo} data-rise>
          <NearPicture>
            <img src={c.careImage}
              srcSet={homeSrcSet(c.careImage)}
              sizes="(max-width:840px) 92vw, (max-width:1120px) 50vw, (max-width:1520px) 43vw, 640px"
              loading="lazy" decoding="async" fetchPriority="low" width={1024} height={1024}
              alt={c.careAlt} />
          </NearPicture>
        </figure>
        <div className={styles.copy}>
          <div data-rise>
            <p className="pc-kicker">For patients and doctors</p>
            <h2 className="pc-display" id="care-title"><Title text={c.careTitle} end={2}/></h2>
            <p className="pc-body">{c.careCopy}</p>
          </div>
          <ul>
            {commitments.map(({Icon,title,copy})=>(
              <li key={title} data-rise>
                <Icon size={28} strokeWidth={1.8} aria-hidden />
                <div><h3>{headingText(title)}</h3><p>{copy}</p></div>
              </li>
            ))}
          </ul>
          <div data-rise>
            <Link className={styles.approach} href={v.mission||v.vision||v.values?"/about#quality":"/about"}>
              Our approach <ArrowUpRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
