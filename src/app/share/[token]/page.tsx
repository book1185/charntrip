import { translate } from "@/lib/messages";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getPublicLink, readerTrip } from "@/lib/public-trip";
import { loadPlannerTrip } from "@/lib/trip-reader";
import { getLocale } from "@/lib/locale";
import { BrandLockup } from "@/components/brand";
import { TripDocument } from "@/components/trip-document";
import { RouteContentTransition } from "@/components/route-content-transition";
export const instant = false;
export const metadata: Metadata = { title: "Shared itinerary · Charntrip", robots: { index: false, follow: false, noarchive: true } };
export default async function SharedTrip({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const link = await getPublicLink(token);
  const loaded = link ? await loadPlannerTrip({ id: link.tripId }) : null;
  const locale = await getLocale();
  if (!link || !loaded) return <RouteContentTransition><main className="document-unavailable"><BrandLockup /><h1>{translate(locale === "th", "sharedTrip", "thisItineraryIsUnavailable")}</h1><p>{translate(locale === "th", "sharedTrip", "theLinkMayHaveExpiredOrBeenDisabledAskTheTripOwnerForANewLink")}</p></main></RouteContentTransition>;
  return <RouteContentTransition><TripDocument trip={readerTrip(loaded.plannerTrip, link)} locale={locale} shared expiresAt={link.expiresAt?.toISOString()} /></RouteContentTransition>;
}
