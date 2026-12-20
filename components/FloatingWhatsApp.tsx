"use client";
import WhatsAppIcon from "./WhatsAppIcon";
import {useWebsite} from "./WebsiteSettings";

export default function FloatingWhatsApp() {
  const {company}=useWebsite();
  if(!company.showWhatsApp)return null;
  const whatsapp={href:"https://wa.me/"+company.whatsapp.replace(/\D/g,"")+"?text="+encodeURIComponent("Hello "+company.name+", I would like to know more about your products."),ariaLabel:"Chat with "+company.name+" on WhatsApp"};
  return (
    <a className="mc-whatsapp" href={whatsapp.href} aria-label={whatsapp.ariaLabel}
      target="_blank" rel="noopener noreferrer">
      <WhatsAppIcon size={33} />
      <span aria-hidden data-nosnippet="">WhatsApp</span>
    </a>
  );
}
