import "server-only";

import { cache } from "react";
import { getPrismaClient } from "@/lib/prisma";
import type { RecentTripRecord } from "@/app/trips/[tripId]/types";

// The shared planner layout cannot depend on a child trip ID. Load only
// navigation metadata here; each trip page still checks its own access.
export const getPlannerNavigationTrips = cache(async (userId: string): Promise<RecentTripRecord[]> => {
  const trips = await getPrismaClient().trip.findMany({
    where: { OR: [{ ownerId: userId }, { shares: { some: { userId } } }] },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, location: true, startsOn: true, endsOn: true, coverImageUrl: true },
  });
  return trips.map((trip) => ({
    ...trip,
    startsOn: trip.startsOn?.toISOString().slice(0, 10) ?? null,
    endsOn: trip.endsOn?.toISOString().slice(0, 10) ?? null,
  }));
});
