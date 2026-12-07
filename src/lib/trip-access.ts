import "server-only";

import { getPrismaClient } from "@/lib/prisma";

export type TripAccessRole = "OWNER" | "COLLABORATOR" | "VIEW_ONLY";

export async function getTripAccess(tripId: string, userId: string) {
  const trip = await getPrismaClient().trip.findFirst({
    where: { id: tripId, OR: [{ ownerId: userId }, { shares: { some: { userId } } }] },
    select: {
      id: true,
      ownerId: true,
      shares: { where: { userId }, select: { role: true } },
    },
  });
  if (!trip) return null;

  const role: TripAccessRole = trip.ownerId === userId ? "OWNER" : trip.shares[0]?.role ?? "VIEW_ONLY";
  return { trip: { id: trip.id, ownerId: trip.ownerId }, role };
}

export async function getEditableTrip(tripId: string, userId: string) {
  const access = await getTripAccess(tripId, userId);
  return access && access.role !== "VIEW_ONLY" ? access.trip : null;
}
