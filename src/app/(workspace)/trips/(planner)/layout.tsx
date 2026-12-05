import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { getCurrentAccount } from "@/lib/accounts";
import { getLocale, getMessages } from "@/lib/locale";
import { getPlannerNavigationTrips } from "@/lib/planner-navigation-data";
import { TripNavigation } from "@/app/trips/[tripId]/trip-navigation";
import { TripSwitcher } from "@/app/trips/[tripId]/trip-switcher";
import { RouteContentTransition } from "@/components/route-content-transition";

export default async function PlannerLayout({ children }: { children: ReactNode }) {
  const [account, locale] = await Promise.all([getCurrentAccount(), getLocale()]);
  if (!account) redirect("/login");

  const trips = await getPlannerNavigationTrips(account.id);

  const t = getMessages(locale);
  const labels = { recentTrips: t.recentTrips, newTrip: t.newTrip, allTrips: t.allTrips };
  const navigation = {
    trips,
    currentId: "",
    locale,
    canCreate: account.role !== "VIEWER",
    labels,
  };

  return (
    <div className="planner-page">
      <AppHeader language={locale} page="trip" account={account} tripSwitcher={
        <TripSwitcher
          label={t.switchTrip}
          tripTitle={t.switchTrip}
          tripTitles={trips.map(({ id, title }) => ({ id, title }))}
          closeLabel={t.close}
        >
          <TripNavigation {...navigation} inSwitcher />
        </TripSwitcher>
      } />
      <div className="planner-layout">
        <aside className="planner-sidebar">
          <div className="planner-sidebar-content">
            <TripNavigation {...navigation} />
          </div>
        </aside>
        <RouteContentTransition>{children}</RouteContentTransition>
      </div>
    </div>
  );
}
