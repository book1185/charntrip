import { cache } from "react";
import type { UserRole } from "@/generated/prisma/enums";
import { getPrismaClient } from "@/lib/prisma";
import type { RecentTripRecord } from "./types";

function dateKey(date: Date | null) {
  return date?.toISOString().slice(0, 10) ?? null;
}

export const getTripNavigationData = cache(async (tripId: string, userId: string, role: UserRole) => {
  const db = getPrismaClient();
  const [trip, accessibleTrips] = await Promise.all([
    db.trip.findFirst({
      where: { id: tripId, OR: [{ ownerId: userId }, { shares: { some: { userId } } }] },
      select: { id: true, ownerId: true, title: true, location: true, startsOn: true, endsOn: true, coverImageUrl: true },
    }),
    db.trip.findMany({
      where: role === "VIEWER" ? { shares: { some: { userId } } } : { ownerId: userId },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: { id: true, title: true, location: true, startsOn: true, endsOn: true, coverImageUrl: true },
    }),
  ]);

  if (!trip) return null;

  const recentTrips: RecentTripRecord[] = [trip, ...accessibleTrips.filter((recent) => recent.id !== trip.id)].map((recent) => ({
    id: recent.id,
    title: recent.title,
    location: recent.location,
    startsOn: dateKey(recent.startsOn),
    endsOn: dateKey(recent.endsOn),
    coverImageUrl: recent.coverImageUrl,
  }));

  return { trip, recentTrips };
});
