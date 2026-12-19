import WhatsAppIcon from "./WhatsAppIcon";

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
      <path d="M7.16 2.38a1.77 1.77 0 0 1 2.03.95l1.44 3.45a2 2 0 0 1-.5 2.27L8.65 10.4a15.9 15.9 0 0 0 5 5l1.35-1.48a2 2 0 0 1 2.27-.5l3.45 1.44a1.77 1.77 0 0 1 .95 2.03l-.58 2.71a2.68 2.68 0 0 1-2.83 2.05C10.1 20.9 3.14 13.94 2.4 5.79a2.68 2.68 0 0 1 2.05-2.83z"/>
    </svg>
  );
}

// Google brand artwork, served inline without external tracking or font loads.
// https://commons.wikimedia.org/wiki/File:Gmail_icon_(2020).svg
function EmailIcon() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="52 42 88 66">
      <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6"/>
      <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15"/>
      <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2"/>
      <path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92"/>
      <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2"/>
    </svg>
  );
}

// https://commons.wikimedia.org/wiki/File:Google_Maps_icon_(2020).svg
export function MapsIcon() {
  return (
    <svg width="15" height="21" aria-hidden="true" focusable="false" viewBox="0 0 92.3 132.3">
      <path fill="#1a73e8" d="M60.2 2.2C55.8.8 51 0 46.1 0 32 0 19.3 6.4 10.8 16.5l21.8 18.3L60.2 2.2z"/>
      <path fill="#ea4335" d="M10.8 16.5C4.1 24.5 0 34.9 0 46.1c0 8.7 1.7 15.7 4.6 22l28-33.3-21.8-18.3z"/>
      <path fill="#4285f4" d="M46.2 28.5c9.8 0 17.7 7.9 17.7 17.7 0 4.3-1.6 8.3-4.2 11.4 0 0 13.9-16.6 27.5-32.7-5.6-10.8-15.3-19-27-22.7L32.6 34.8c3.3-3.8 8.1-6.3 13.6-6.3"/>
      <path fill="#fbbc04" d="M46.2 63.8c-9.8 0-17.7-7.9-17.7-17.7 0-4.3 1.5-8.3 4.1-11.3l-28 33.3c4.8 10.6 12.8 19.2 21 29.9l34.1-40.5c-3.3 3.9-8.1 6.3-13.5 6.3"/>
      <path fill="#34a853" d="M59.1 109.2c15.4-24.1 33.3-35 33.3-63 0-7.7-1.9-14.9-5.2-21.3L25.6 98c2.6 3.4 5.3 7.3 7.9 11.3 9.4 14.5 6.8 23.1 12.8 23.1s3.4-8.7 12.8-23.2"/>
    </svg>
  );
}

const icons = { Phone: PhoneIcon, Email: EmailIcon, WhatsApp: WhatsAppIcon };
export type Channel = keyof typeof icons;

export function ContactIcon({ channel, className = "" }: { channel: Channel; className?: string }) {
  const Icon = icons[channel];
  return (
    <span className={("mc-contact-icon " + className).trim()} data-channel={channel} aria-hidden="true">
      <Icon />
    </span>
  );
}
