"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Map, Plus } from "lucide-react";
import { TripCover } from "@/components/trip-cover";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import type { Locale, Messages } from "@/lib/locale";
import { formatTripRange } from "@/lib/trip-dates";
import type { RecentTripRecord } from "./types";

type TripNavigationLabels = Pick<Messages, "recentTrips" | "newTrip" | "allTrips">;

type TripNavigationProps = {
  trips: RecentTripRecord[];
  currentId: string;
  locale: Locale;
  canCreate: boolean;
  labels: TripNavigationLabels;
  inSwitcher?: boolean;
};

export function TripNavigation({ trips, currentId, locale, canCreate, labels, inSwitcher = false }: TripNavigationProps) {
  const pathname = usePathname();
  const activeTripId = pathname.split("/")[2] || currentId;
  const currentTrip = trips.find((trip) => trip.id === activeTripId);
  const recentTrips = currentTrip
    ? [currentTrip, ...trips.filter((trip) => trip.id !== activeTripId).slice(0, 8)]
    : trips.slice(0, 8);
  const newTrip = (
    <Button variant={inSwitcher ? "default" : "ghost"} className="new-trip-link" asChild>
      <Link href="/trips?new=1"><Plus aria-hidden="true" />{labels.newTrip}</Link>
    </Button>
  );

  return (
    <>
      {!inSwitcher && <h2 className="trip-navigation-heading">{labels.recentTrips}</h2>}
      <nav className={inSwitcher ? "app-dialog-body trip-navigation-list" : "trip-navigation-list"} aria-label={labels.recentTrips}>
        {recentTrips.map((trip) => {
          const current = trip.id === activeTripId;
          const subtitle = trip.location || formatTripRange(trip.startsOn, trip.endsOn, locale);
          const link = (
            <Link key={trip.id} className="trip-navigation-link" href={`/trips/${trip.id}`} aria-current={current ? "page" : undefined} scroll={!current}>
              <TripCover src={trip.coverImageUrl} className="trip-navigation-cover" fallbackLabel={trip.title} />
              <span className="trip-navigation-copy">
                <strong title={trip.title}>{trip.title}</strong>
                {subtitle && <small data-location={Boolean(trip.location) || undefined} title={subtitle}>{subtitle}</small>}
              </span>
            </Link>
          );
          return inSwitcher ? <DialogClose key={trip.id} asChild>{link}</DialogClose> : link;
        })}
      </nav>
      {inSwitcher ? (
        <div className="app-dialog-footer trip-switcher-footer">
          <DialogClose asChild>
            <Button variant="ghost" asChild><Link href="/trips"><ArrowLeft aria-hidden="true" />{labels.allTrips}</Link></Button>
          </DialogClose>
          {canCreate && <DialogClose asChild>{newTrip}</DialogClose>}
        </div>
      ) : (
        <div className="trip-navigation-actions">
          <Button variant="ghost" asChild><Link href="/trips"><Map aria-hidden="true" />{labels.allTrips}</Link></Button>
          {canCreate && newTrip}
        </div>
      )}
    </>
  );
}
