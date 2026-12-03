import { notFound, redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/accounts";
import { loadPlannerTrip } from "@/lib/trip-reader";
import { AppHeader } from "@/components/app-header";
import { getLocale, getMessages } from "@/lib/locale";
import { getPrismaClient } from "@/lib/prisma";
import { PlannerClient } from "./planner-client";
import { TripNavigation } from "./trip-navigation";
import { TripSwitcher } from "./trip-switcher";
import type { RecentTripRecord } from "./types";

export const instant = false;

function dateKey(date: Date | null) {
  return date?.toISOString().slice(0, 10) ?? null;
}

export default async function TripPlannerPage({ params }: PageProps<"/trips/[tripId]">) {
  const { tripId } = await params;
  const user = await getCurrentAccount();
  if (!user) redirect("/login");

  const db = getPrismaClient();
  const loaded = await loadPlannerTrip({ id: tripId, OR: [{ ownerId: user.id }, { shares: { some: { userId: user.id } } }] });
  if (!loaded) notFound();
  const { trip, plannerTrip } = loaded;

  const accessibleTrips = user.role === "VIEWER"
    ? await db.trip.findMany({
      where: { shares: { some: { userId: user.id } } },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: { id: true, title: true, location: true, startsOn: true, endsOn: true, coverImageUrl: true },
    })
    : await db.trip.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: { id: true, title: true, location: true, startsOn: true, endsOn: true, coverImageUrl: true },
    });

  const recentTrips: RecentTripRecord[] = [trip, ...accessibleTrips.filter((recent) => recent.id !== trip.id)].map((recent) => ({
    id: recent.id,
    title: recent.title,
    location: recent.location,
    startsOn: dateKey(recent.startsOn),
    endsOn: dateKey(recent.endsOn),
    coverImageUrl: recent.coverImageUrl,
  }));

  const locale = await getLocale();
  const t = getMessages(locale);
  const navigation = { trips: recentTrips, currentId: trip.id, locale, canCreate: user.role !== "VIEWER" };

  return (
    <div className="planner-page">
      <AppHeader language={locale} page="trip" account={user} tripSwitcher={
        <TripSwitcher label={t.switchTrip} tripTitle={trip.title} closeLabel={t.close}>
          <TripNavigation {...navigation} inSwitcher />
        </TripSwitcher>
      } />
      <div className="planner-layout">
        <aside className="planner-sidebar">
          <div className="planner-sidebar-content">
            <TripNavigation {...navigation} />
          </div>
        </aside>
        <PlannerClient trip={plannerTrip} canEdit={navigation.canCreate && trip.ownerId === user.id} locale={locale} />
      </div>
    </div>
  );
}
