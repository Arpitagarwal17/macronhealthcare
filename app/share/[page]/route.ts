import { keys, shareCard } from "@/lib/ShareCard";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return keys.filter(key=>key!=="home").map(page=>({page}));
}
export async function GET(_request: Request, {params}: {params: Promise<{page:string}>}) {
  return shareCard((await params).page);
}
