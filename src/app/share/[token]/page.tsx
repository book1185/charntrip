import { translate } from "@/lib/messages";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getPublicLink, readerTrip } from "@/lib/public-trip";
import { loadPlannerTrip } from "@/lib/trip-reader";
import { getLocale } from "@/lib/locale";
import { BrandLockup } from "@/components/brand";
import { TripDocument } from "@/components/trip-document";
import { MotionBoundary } from "@/components/motion-boundary";
export const instant = false;
export const metadata: Metadata = { title: "Shared itinerary · Charntrip", robots: { index: false, follow: false, noarchive: true } };
export default async function SharedTrip({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  await connection();
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const link = await getPublicLink(token);
  const loaded = link ? await loadPlannerTrip({ id: link.tripId }) : null;
  const requestedLocale = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  const locale = requestedLocale === "th" || requestedLocale === "en" ? requestedLocale : await getLocale();
  if (!link || !loaded) return <MotionBoundary><main className="document-unavailable"><BrandLockup /><h1>{translate(locale === "th", "sharedTrip", "thisItineraryIsUnavailable")}</h1><p>{translate(locale === "th", "sharedTrip", "theLinkMayHaveExpiredOrBeenDisabledAskTheTripOwnerForANewLink")}</p></main></MotionBoundary>;
  return <MotionBoundary><TripDocument trip={readerTrip(loaded.plannerTrip, { ...link, includeRoomCosts: true, includeBookingCosts: true })} locale={locale} shared expiresAt={link.expiresAt?.toISOString()} /></MotionBoundary>;
}
