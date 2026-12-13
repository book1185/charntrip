import { notFound, redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/accounts";
import { getPrismaClient } from "@/lib/prisma";
import { loadPlannerTrip } from "@/lib/trip-reader";
import { readerTrip } from "@/lib/public-trip";
import { getLocale } from "@/lib/locale";
import { TripDocument } from "@/components/trip-document";
import { MotionBoundary } from "@/components/motion-boundary";
import { translate } from "@/lib/messages";
export const instant = false;
export const metadata = { title: "PDF preview · Charntrip", robots: { index: false, follow: false } };
export default async function ExportTrip({ params, searchParams }: { params: Promise<{ tripId: string }>; searchParams: Promise<{ costs?: string; attachments?: string; day?: string }> }) {
  const user = await getCurrentAccount();
  if (!user) redirect("/login");
  const { tripId } = await params;
  const options = await searchParams;
  const loaded = await loadPlannerTrip({ id: tripId, OR: [{ ownerId: user.id }, { shares: { some: { userId: user.id } } }] });
  if (!loaded) notFound();
  const link = await getPrismaClient().tripPublicLink.findFirst({ where: { tripId, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } });
  const includeCosts = options.costs === undefined || options.costs === "1";
  const includeAttachments = options.attachments !== "0";
  // Use public asset links only when the owner enabled the matching visibility.
  const useLink = link && (!includeAttachments || link.includeAttachments) && (!includeCosts || link.includeCosts);
  const locale = await getLocale();
  const fullTrip = readerTrip(loaded.plannerTrip, { includeCosts, includeAttachments, includeRoomAssignments: true, token: useLink ? link.token : undefined });
  const selectedDayIndex = options.day ? fullTrip.days.findIndex(({ id }) => id === options.day) : -1;
  if (options.day && selectedDayIndex < 0) notFound();
  const selectedDay = selectedDayIndex >= 0 ? fullTrip.days[selectedDayIndex] : null;
  const trip = selectedDay ? (() => {
    const itemIds = new Set(selectedDay.items.map(({ id }) => id));
    const bookingIds = new Set(selectedDay.bookings.map(({ id }) => id));
    return {
      ...fullTrip,
      startsOn: selectedDay.date,
      endsOn: selectedDay.date,
      days: [{
        ...selectedDay,
        title: selectedDay.title || translate(locale === "th", "tripDocument", "dayIndex1", { index1: selectedDayIndex + 1 }),
      }],
      bookings: fullTrip.bookings.filter(({ id }) => bookingIds.has(id)),
      moneyEntries: fullTrip.moneyEntries.filter(({ dayId, itemId, bookingId }) =>
        dayId === selectedDay.id || Boolean(itemId && itemIds.has(itemId)) || Boolean(bookingId && bookingIds.has(bookingId)),
      ),
    };
  })() : fullTrip;
  return <MotionBoundary><TripDocument trip={trip} locale={locale} /></MotionBoundary>;
}
