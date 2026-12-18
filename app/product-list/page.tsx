import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";

export const metadata: Metadata = {
  alternates: { canonical: "/product-portfolio" },
  robots: { index: false, follow: true },
};

export default function ProductListPage() {
  permanentRedirect("/product-portfolio");
}