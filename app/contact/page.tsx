import { COMPANY_SOCIAL_IMAGE } from "@/data/seo";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { ContactIcon, MapsIcon } from "@/components/ContactIcons";
import { companyInfo,content } from "@/lib/content";
import { headingText } from "@/components/story/Headline";
import "@/components/story/care.css";
import styles from "./contact.module.css";

// Use the Google Maps listing for 78 SBBJ Officers Colony, not the neighbourhood centre.
const jaipurEmbed = "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3558.7945684495535!2d75.7470379!3d26.878267200000003!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x396db54e85a3eae7%3A0xe0799d116478de62!2sMacron%20Health%20Care!5e0!3m2!1sen!2sin!4v1797707421382!5m2!1sen!2sin";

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
            const jaipur = map && city.trim().toLowerCase() === "jaipur";
            const query = jaipur ? "Macron Health Care SBBJ Officers Colony Jaipur Rajasthan" : lines.join(" ");
            const maps = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);
            return <div key={label} id={jaipur ? "jaipur" : undefined} className={styles.location}>
              <div className={styles.place}>
                <h3>{headingText(city)}</h3>
                {v.maps && map && <a href={maps} target="_blank" rel="noopener noreferrer"
                    aria-label={"View on map, " + city + " (opens Google Maps in a new tab)"}>
                  <MapsIcon /> View on map <ArrowUpRight size={16} aria-hidden />
                </a>}
              </div>
              <p className={styles.office}>{role}</p>
              <address>{lines.join(" ")}</address>
              {v.maps && jaipur && <iframe
                title="Macron Health Care, Jaipur depot on Google Maps"
                className={styles.map} src={jaipurEmbed}
                loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
                width="600" height="320"
              />}
            </div>;
          })}
        </section>}
      </div>
    </div>
  );
}
