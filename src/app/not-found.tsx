import { translate } from "@/lib/messages";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { getLocale } from "@/lib/locale";

export default async function NotFound() {
  const locale = await getLocale();
  const thai = locale === "th";

  return <main className="document-unavailable">
    <Brand label={translate(thai, "notFound", "home")} />
    <h1>{translate(thai, "notFound", "pageNotFound")}</h1>
    <p>{translate(thai, "notFound", "thisLinkMayBeIncorrectOrThePageMayHaveMoved")}</p>
    <Button variant="outline" asChild><Link href="/">{translate(thai, "notFound", "backToHome")}</Link></Button>
  </main>;
}
