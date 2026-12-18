import type { ReactNode } from "react";
import {companyInfo,content} from "@/lib/content";
import SectionLinks from "./SectionLinks";
import styles from "./policies.module.css";

type Part = { id:string; title:string; content:ReactNode };
type PolicyProps = { title: ReactNode; sections:Part[] };

export async function Email() {
  const company=await companyInfo();
  return <a href={company.contactLinks.email.href}>{company.email}</a>;
}

export default async function PolicyPage({ title, sections }: PolicyProps) {
  const company=await companyInfo();
  const date=((await content()) as {policyDates?:Record<string,string>}).policyDates?.[sections[0].id] || "2026-12-18";
  return (
    <div className={styles.policy}>
      <div className={styles.masthead}>
        <div className="mc-boundary">
          <p className={styles.brand}>{company.displayName}</p>
          <h1>{title}</h1>
          <p className={styles.date}>Last updated <time dateTime={date}>{new Date(date).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"})}</time></p>
        </div>
      </div>
      <div className={`mc-boundary ${styles.reading}`}>
        <SectionLinks sections={sections.map(({id,title}) => ({id,title}))} />
        <div className={styles.body}>
          {sections.map(({id,title,content}) =>
            <section key={id} aria-labelledby={id} className={styles.part}>
              <h2 id={id} tabIndex={-1}>{title}</h2>
              {content}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}