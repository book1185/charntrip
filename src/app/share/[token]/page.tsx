import type { Metadata } from "next";
import { connection } from "next/server";
import { getPublicLink, readerTrip } from "@/lib/public-trip";
import { loadPlannerTrip } from "@/lib/trip-reader";
import { getLocale } from "@/lib/locale";
import { TripDocument } from "@/components/trip-document";
export const instant = false;
export const metadata: Metadata = { title: "Shared itinerary · elsewhere", robots: { index: false, follow: false, noarchive: true } };
export default async function SharedTrip({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const link = await getPublicLink(token);
  const loaded = link ? await loadPlannerTrip({ id: link.tripId }) : null;
  const locale = await getLocale();
  if (!link || !loaded) return <main className="document-unavailable"><span>elsewhere</span><h1>{locale === "th" ? "ลิงก์นี้ไม่พร้อมใช้งาน" : "This itinerary is unavailable"}</h1><p>{locale === "th" ? "ลิงก์อาจหมดอายุหรือถูกปิดแล้ว ขอรับลิงก์ใหม่จากเจ้าของทริป" : "The link may have expired or been disabled. Ask the trip owner for a new link."}</p></main>;
  return <TripDocument trip={readerTrip(loaded.plannerTrip, link)} locale={locale} shared expiresAt={link.expiresAt?.toISOString()} />;
}
