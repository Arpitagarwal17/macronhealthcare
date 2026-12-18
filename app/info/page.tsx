import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";

export const metadata: Metadata = {
  alternates: { canonical: "/company-info" },
  robots: { index: false, follow: true },
};

export default function InfoPage() {
  permanentRedirect("/company-info");
}