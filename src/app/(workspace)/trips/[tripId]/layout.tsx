import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { getCurrentAccount } from "@/lib/accounts";
import { getLocale, getMessages } from "@/lib/locale";
import { getTripNavigationData } from "@/app/trips/[tripId]/navigation-data";
import { TripNavigation } from "@/app/trips/[tripId]/trip-navigation";
import { TripSwitcher } from "@/app/trips/[tripId]/trip-switcher";

export default async function TripLayout({ children, params }: { children: ReactNode; params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const [account, locale] = await Promise.all([getCurrentAccount(), getLocale()]);
  if (!account) redirect("/login");

  const navigationData = await getTripNavigationData(tripId, account.id, account.role);
  if (!navigationData) notFound();

  const t = getMessages(locale);
  const labels = { recentTrips: t.recentTrips, newTrip: t.newTrip, allTrips: t.allTrips };
  const navigation = {
    trips: navigationData.recentTrips,
    currentId: navigationData.trip.id,
    locale,
    canCreate: account.role !== "VIEWER",
    labels,
  };

  return (
    <div className="planner-page">
      <AppHeader language={locale} page="trip" account={account} tripSwitcher={
        <TripSwitcher
          label={t.switchTrip}
          tripTitle={navigationData.trip.title}
          tripTitles={navigationData.recentTrips.map(({ id, title }) => ({ id, title }))}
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
        {children}
      </div>
    </div>
  );
}
