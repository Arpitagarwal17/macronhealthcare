import {
  BadgeCheck,
  CalendarDays,
  FileText,
  Globe2,
  MapPin,
  UserRound,
} from "lucide-react";
import { ContactIcon, type Channel } from "./ContactIcons";
import type { ReactElement } from "react";
import { companyInfo,content } from "@/lib/content";

export default async function CompanyInfoContent() {
  const company=await companyInfo(),v=(await content()).site.visibility;
  return (
    <section className="page-shell py-10 sm:py-14">
      <div className="max-w-3xl">
        <p className="eyebrow">Company information</p>
        <h1 className="page-heading mt-3">
          {company.displayName}
        </h1>
        {v.tagline&&<p className="mt-4 text-lg font-semibold leading-8 text-blue">
          {company.tagline}
        </p>}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {v.leadership&&<InfoCard icon={<UserRound />} label={(await content()).site.about.role} value={company.director} />}
        {v.year&&<InfoCard icon={<CalendarDays />} label="Serving Since" value={company.servingSince} />}
        <InfoCard icon={<BadgeCheck />} label="Commitment" value="Quality and Services" />
        {v.contactPhone&&<InfoCard
          icon="Phone"
          label="Contact Number"
          value={company.contactLinks.phone.display}
          href={company.contactLinks.phone.href}
        />}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="section-heading">Contact channels</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {v.contactChat&&<InfoCard
              icon="WhatsApp"
              label="WhatsApp"
              value={company.contactLinks.whatsapp.display}
              href={company.contactLinks.whatsapp.href}
              external
            />}
            {v.contactEmail&&<InfoCard
              icon="Email"
              label="Email"
              value={company.contactLinks.email.display}
              href={company.contactLinks.email.href}
            />}
            <InfoCard
              icon={<Globe2 />}
              label="Website"
              value={company.contactLinks.website.display}
              href={company.contactLinks.website.href}
            />
          </div>
        </section>

        {v.registration&&<section>
          <h2 className="section-heading">Registrations</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {company.registrations.map((item) => (
              <InfoCard
                key={item.label}
                icon={<FileText />}
                label={item.label}
                value={item.value}
              />
            ))}
          </div>
        </section>}
      </div>

      {v.locations&&<section className="mt-10">
        <h2 className="section-heading">Business addresses</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {company.addresses.map((address) => (
            <article key={address.label} className="surface-card flex gap-4 p-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-porcelain text-tealDark">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-heading text-lg font-semibold text-blue">
                  {address.label}
                </h3>
                <address className="mt-2 not-italic leading-7 text-slate">
                  {address.lines.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </address>
              </div>
            </article>
          ))}
        </div>
      </section>}
    </section>
  );
}

function InfoCard({
  icon,
  label,
  value,
  href,
  external = false,
}: {
  icon: ReactElement | Channel;
  label: string;
  value: string;
  href?: string;
  external?: boolean;
}) {
  const content = (
    <>
      {typeof icon === "string" ? <ContactIcon channel={icon} /> : (
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-porcelain text-tealDark [&_svg]:h-5 [&_svg]:w-5">
          {icon}
        </span>
      )}
      <p className="mt-4 field-label">{label}</p>
      <p className="mt-2 break-words text-base font-semibold leading-6 text-blue">{value}</p>
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        className="surface-card block p-5 transition hover:-translate-y-0.5 hover:border-blue/35"
      >
        {content}
      </a>
    );
  }

  return <article className="surface-card p-5">{content}</article>;
}