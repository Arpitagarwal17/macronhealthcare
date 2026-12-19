import Link from "next/link";
import { companyInfo, content } from "@/lib/content";
import { homeSrcSet } from "@/lib/homeImages";
import { headingText, Title } from "./story/Headline";
import styles from "./CompanyInfoContent.module.css";

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <span className={styles.arrow} data-diagonal={diagonal} aria-hidden="true" />;
}

export default async function CompanyInfoContent() {
  const { site: { about, visibility: v } } = await content();
  const company = await companyInfo();
  const links = company.contactLinks;
  const channels = [
    { label: "Phone", image: "phone", visible: v.contactPhone, ...links.phone },
    { label: "WhatsApp", image: "whatsapp", visible: v.contactChat, ...links.whatsapp },
    { label: "Email", image: "email", visible: v.contactEmail, ...links.email },
  ].filter(channel => channel.visible);

  const facts = [
    {
      label: about.role, value: company.director, visible: v.leadership,
      image: v.portrait ? about.portrait : "", portrait: true,
    },
    {
      label: "Serving since", value: company.servingSince, visible: v.year,
      image: "/company/calendar.png", portrait: false,
    },
    {
      label: "Our commitment", value: company.tagline.replace(/^Committed to\s+/i, ""),
      visible: v.tagline, image: "/company/medal.png", portrait: false,
    },
  ].filter(fact => fact.visible && fact.value);

  return (
    <div className={styles.company}>
      <header className={styles.hero}>
        <img className={styles.photo} src="/images/macron-doctors-hero-v3.webp"
          width={1774} height={887} fetchPriority="high"
          alt="Two clinicians reviewing information on a tablet" />
        <div className="mc-boundary">
          <div className={styles.intro}>
            <p className={styles.kicker}>Company Information</p>
            <h1><Title text={company.displayName} end={2} /></h1>
            <p className={styles.summary}>
              We serve families across India with medicines, nutritional supplements and Ayurvedic products.
            </p>
            {(v.navProducts || v.story) && (
              <div className={styles.actions}>
                {v.navProducts && <Link className={styles.primary} href="/product-portfolio" prefetch={false}>
                  Product Portfolio <Arrow />
                </Link>}
                {v.story && <Link className={styles.story} href="/about#story" prefetch={false}>
                  Our story <Arrow />
                </Link>}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="mc-boundary">
        {facts.length > 0 && (
          <dl className={styles.facts} aria-label="Company details">
            {facts.map(fact => (
              <div key={fact.label} className={styles.fact}>
                <dt>
                  {fact.image && <img src={fact.image} alt="" width={64} height={64}
                    srcSet={fact.portrait ? homeSrcSet(fact.image) : undefined}
                    sizes={fact.portrait ? "68px" : undefined}
                    className={fact.portrait ? styles.portrait : styles.symbol} />}
                  <span>{fact.label}</span>
                </dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className={styles.directory}>
          {channels.length > 0 && (
            <section aria-labelledby="company-contact">
              <h2 id="company-contact">Get in touch</h2>
              <ul className={styles.channels}>
                {channels.map(({ label, image, href, display }) => (
                  <li key={label}>
                    <a href={href} target={image === "whatsapp" ? "_blank" : undefined} rel="noopener noreferrer">
                      <img src={`/company/${image}.png`} alt="" width={44} height={44}
                        className={styles.badge} data-channel={image} />
                      <span>
                        <span className={styles.label}>{label}</span>
                        <span className={styles.value}>{display}</span>
                      </span>
                      <Arrow diagonal />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {v.locations && (
            <section aria-labelledby="company-locations">
              <h2 id="company-locations">Our locations</h2>
              <div className={styles.offices}>
                {company.addresses.map(({ city, label, lines, role, map }) => (
                  <article key={label}>
                    <img src="/company/maps.png" width={44} height={44} alt="" className={styles.badge} />
                    <div>
                      <div className={styles.place}>
                        <h3>{headingText(city)}</h3>
                        <span>{role}</span>
                      </div>
                      <address>{lines.join(" ")}</address>
                      {v.maps && map && city.trim().toLowerCase() === "jaipur" && (
                        <Link href="/contact#jaipur" prefetch={false} className={styles.mapLink}
                          aria-label="View Jaipur on map">
                          View on map <Arrow />
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
