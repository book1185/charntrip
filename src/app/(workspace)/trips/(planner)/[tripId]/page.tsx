import { notFound, redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/accounts";
import { loadPlannerTrip } from "@/lib/trip-reader";
import { getLocale } from "@/lib/locale";
import { getMessages } from "@/lib/messages";
import { PlannerClient } from "@/app/trips/[tripId]/planner-client";
import { getTripNavigationData } from "@/app/trips/[tripId]/navigation-data";
import { ToastOnMount } from "@/components/ui/toast";
import { getTripAccess } from "@/lib/trip-access";

export const instant = false;

export default async function TripPlannerPage({ params, searchParams }: PageProps<"/trips/[tripId]">) {
  const [{ tripId }, query] = await Promise.all([params, searchParams]);
  const user = await getCurrentAccount();
  if (!user) redirect("/login");

  const [loaded, locale, navigationData, access] = await Promise.all([
    loadPlannerTrip({ id: tripId, OR: [{ ownerId: user.id }, { shares: { some: { userId: user.id } } }] }),
    getLocale(),
    getTripNavigationData(tripId, user.id),
    getTripAccess(tripId, user.id),
  ]);
  if (!loaded || !navigationData || !access) notFound();
  const { plannerTrip } = loaded;

  return <>
    {query.created === "1" && <ToastOnMount message={getMessages(locale).copy.workspaceTrips.tripCreated} kind="success" clearParams="created" />}
    <PlannerClient trip={plannerTrip} canEdit={access.role !== "VIEW_ONLY"} canManage={access.role === "OWNER"} locale={locale} />
  </>;
}
