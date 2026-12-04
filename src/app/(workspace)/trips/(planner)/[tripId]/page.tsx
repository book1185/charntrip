import { notFound, redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/accounts";
import { loadPlannerTrip } from "@/lib/trip-reader";
import { getLocale } from "@/lib/locale";
import { getMessages } from "@/lib/messages";
import { PlannerClient } from "@/app/trips/[tripId]/planner-client";
import { getTripNavigationData } from "@/app/trips/[tripId]/navigation-data";
import { ToastOnMount } from "@/components/ui/toast";

export const instant = false;

export default async function TripPlannerPage({ params, searchParams }: PageProps<"/trips/[tripId]">) {
  const [{ tripId }, query] = await Promise.all([params, searchParams]);
  const user = await getCurrentAccount();
  if (!user) redirect("/login");

  const [loaded, locale, navigationData] = await Promise.all([
    loadPlannerTrip({ id: tripId, OR: [{ ownerId: user.id }, { shares: { some: { userId: user.id } } }] }),
    getLocale(),
    getTripNavigationData(tripId, user.id, user.role),
  ]);
  if (!loaded || !navigationData) notFound();
  const { trip, plannerTrip } = loaded;

  return <>
    {query.created === "1" && <ToastOnMount message={getMessages(locale).copy.workspaceTrips.tripCreated} kind="success" clearParams="created" />}
    <PlannerClient trip={plannerTrip} canEdit={user.role !== "VIEWER" && trip.ownerId === user.id} locale={locale} />
  </>;
}
