import { shareCard } from "@/lib/ShareCard";

export const alt = "Macron Health Care pharmaceutical company in India";
export const size = {width:1200,height:630};
export const contentType = "image/png";
export const runtime = "nodejs";
export const dynamic = "force-static";

export default function OpenGraphImage() {
  return shareCard("home");
}
