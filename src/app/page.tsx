import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "@/components/app-header";
import { TravelPreview } from "@/components/travel-preview";
import { TripDetailsSummary } from "@/components/trip-details-summary";
import { getCurrentAccount } from "@/lib/accounts";
import { getLocale, getMessages } from "@/lib/locale";

export const instant = false;

export default async function Home() {
  const [user, locale] = await Promise.all([getCurrentAccount(), getLocale()]);
  const t = getMessages(locale);

  return (
    <div className="home-page">
      <AppHeader language={locale} page="home" account={user} />
      <main className="home-hero">
        <div className="hero-copy">
          <h1>{t.heroTitle}</h1>
          <p>{t.heroDescription}</p>
          <Button asChild size="lg" className="hero-cta">
            <Link href={user ? "/trips" : "/register"}>{user ? t.goToTrips : t.planFirstTrip}<ArrowRight aria-hidden="true" /></Link>
          </Button>
        </div>
        <TravelPreview locale={locale} showRoute />
        <TripDetailsSummary messages={t} className="home-feature-summary" />
      </main>
    </div>
  );
}
