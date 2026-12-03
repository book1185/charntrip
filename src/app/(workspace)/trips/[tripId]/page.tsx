import { notFound, redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/accounts";
import { loadPlannerTrip } from "@/lib/trip-reader";
import { getLocale } from "@/lib/locale";
import { PlannerClient } from "@/app/trips/[tripId]/planner-client";
import { getTripNavigationData } from "@/app/trips/[tripId]/navigation-data";

export const instant = false;

export default async function TripPlannerPage({ params }: PageProps<"/trips/[tripId]">) {
  const { tripId } = await params;
  const user = await getCurrentAccount();
  if (!user) redirect("/login");

  const [loaded, locale, navigationData] = await Promise.all([
    loadPlannerTrip({ id: tripId, OR: [{ ownerId: user.id }, { shares: { some: { userId: user.id } } }] }),
    getLocale(),
    getTripNavigationData(tripId, user.id, user.role),
  ]);
  if (!loaded || !navigationData) notFound();
  const { trip, plannerTrip } = loaded;

  return <PlannerClient trip={plannerTrip} canEdit={user.role !== "VIEWER" && trip.ownerId === user.id} locale={locale} />;
}
