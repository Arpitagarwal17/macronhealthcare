"use client";
import {useWebsite} from "./WebsiteSettings";

export default function FloatingWhatsApp() {
  const {company}=useWebsite();
  if(!company.showWhatsApp)return null;
  const whatsapp={href:"https://wa.me/"+company.whatsapp.replace(/\D/g,"")+"?text="+encodeURIComponent("Hello "+company.name+", I would like to know more about your products."),ariaLabel:"Chat with "+company.name+" on WhatsApp"};
  return (
    <a className="mc-whatsapp" href={whatsapp.href} aria-label={whatsapp.ariaLabel}
      target="_blank" rel="noopener noreferrer">
      <svg viewBox="0 0 32 32" width="33" height="33" aria-hidden fill="currentColor">
        <path fillRule="evenodd" d="M16.04 2a13.77 13.77 0 0 0-11.9 20.7L2.17 30l7.47-1.96A13.78 13.78 0 1 0 16.04 2Zm0 2.36A11.42 11.42 0 1 1 10.2 25.6l-.42-.24-4.29 1.13 1.14-4.18-.27-.44A11.43 11.43 0 0 1 16.04 4.36Z" />
        <path d="M12.08 9.63c-.28-.67-.59-.69-.88-.7l-.77-.01c-.28 0-.73.1-1.12.52-.4.42-1.48 1.45-1.48 3.52 0 2.08 1.51 4.09 1.72 4.37.21.29 2.98 4.56 7.21 6.39 1.01.43 1.79.69 2.4.89 1.01.32 1.93.28 2.67.16.82-.12 2.5-1.02 2.85-2.01.36-.99.36-1.84.25-2.02-.11-.17-.39-.28-.82-.49-.42-.22-2.49-1.23-2.88-1.37-.39-.15-.67-.22-.95.21-.28.42-1.09 1.37-1.34 1.65-.24.29-.49.33-.91.12-.42-.22-1.79-.67-3.4-2.11-1.26-1.12-2.12-2.5-2.37-2.92-.25-.43-.03-.65.19-.86.18-.19.41-.5.62-.74.22-.25.29-.43.43-.71.15-.28.07-.53-.03-.74-.11-.21-.93-2.29-1.3-3.14Z" transform="translate(1.54 .66) scale(.9)" />
      </svg>
      <span aria-hidden>WhatsApp</span>
    </a>
  );
}