import { COMPANY_SOCIAL_IMAGE } from "@/data/seo";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { ContactIcon, MapsIcon } from "@/components/ContactIcons";
import { companyInfo,content } from "@/lib/content";
import { headingText } from "@/components/story/Headline";
import "@/components/story/care.css";
import styles from "./contact.module.css";

const description = "Contact Macron Health Care by phone, email or WhatsApp and find our registered office and depot.";
export const metadata: Metadata = {
  title: "Contact Us",
  description,
  alternates: { canonical: "/contact" },
  openGraph: {
    siteName: "Macron Health Care", locale: "en_IN", type: "website",
    images: [COMPANY_SOCIAL_IMAGE],
    url: "/contact", title: "Contact Macron Health Care", description },
};

export default async function ContactPage() {
  const company=await companyInfo(),c=(await content()).site.company,v=(await content()).site.visibility;
  const channels = ([
    { label: "Phone", ...company.contactLinks.phone, visible: v.contactPhone },
    { label: "Email", ...company.contactLinks.email, visible: v.contactEmail },
    { label: "WhatsApp", ...company.contactLinks.whatsapp, display: "Start a chat", visible: v.contactChat },
  ] as const).filter(channel => channel.visible);

  return (
    <div className="care">
      <div className={`mc-boundary ${styles.contact}`}>
        <section aria-labelledby="contact-title">
          <p className="pc-kicker">{company.displayName}</p>
          <h1 id="contact-title" className="pc-display">Contact <em>us</em></h1>
          {v.contactIntro&&<p className={`pc-body ${styles.intro}`}>{c.intro}</p>}
          <ul className={styles.channels}>
            {channels.map(({ label, display, href }) => (
              <li key={label}>
                <a href={href} rel="noopener noreferrer" target={label === "WhatsApp" ? "_blank" : undefined}>
                  <ContactIcon className={styles.symbol} channel={label} />
                  <span><span className={styles.label}>{label}</span><span className={styles.value}>{display}</span></span>
                  <ArrowUpRight size={21} aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </section>
        {v.locations&&<section className={styles.locations} aria-labelledby="offices-title">
          <h2 className="pc-kicker" id="offices-title">Our locations</h2>
          {company.addresses.map(({ label, lines, city, role, map }) => {
            const maps = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(lines.join(" "));
            return <div key={label} className={styles.location}>
              <h3>{headingText(city)}</h3>
              <p className={styles.office}>{role}</p>
              <address>{lines.join(" ")}</address>
              {v.maps&&map&&<a href={maps} target="_blank" rel="noopener noreferrer" aria-label={"View on map, " + city + " (opens Google Maps in a new tab)"}>
                <MapsIcon /> View on map <ArrowUpRight size={16} aria-hidden />
              </a>}
            </div>;
          })}
        </section>}
      </div>
    </div>
  );
}
