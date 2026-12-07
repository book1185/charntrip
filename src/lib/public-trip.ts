import "server-only";
import { getPrismaClient } from "@/lib/prisma";
import type { TripRecord } from "@/app/trips/[tripId]/types";

export async function getPublicLink(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return getPrismaClient().tripPublicLink.findFirst({ where: { token, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } });
}

// Only the public document's fields and resources leave the server.
export function readerTrip(trip: TripRecord, options: { token?: string; includeCosts: boolean; includeAttachments: boolean; includeRoomAssignments?: boolean; includeRoomCosts?: boolean; includeBookingCosts?: boolean }): TripRecord {
  const resource = (url: string | null) => {
    if (!url || !options.token) return url;
    const prefix = `/api/trips/${encodeURIComponent(trip.id)}/`;
    if (url.startsWith(prefix)) return `/share/${options.token}/assets/${url.slice(prefix.length)}`;
    return /^https?:\/\//.test(url) || (url.startsWith("/") && !url.startsWith("//")) ? url : null;
  };
  const attachments = (rows: TripRecord['attachments']) => options.includeAttachments ? rows.map(row => ({ ...row, url: resource(row.url) ?? "" })) : [];
  const links = (rows: TripRecord['bookings'][number]['links']) => rows.map(row => ({ ...row, url: resource(row.url) ?? "" }));
  const visibleBookingPriceIds = new Set(trip.bookings
    .filter(row => row.status === "ACTIVE" && (row.kind === "STAY" || row.kind === "RENTAL"))
    .map(row => row.id));
  const visibleCosts = options.includeCosts
    ? trip.moneyEntries
    : options.includeBookingCosts
      ? trip.moneyEntries.filter(row => row.bookingId !== null && visibleBookingPriceIds.has(row.bookingId))
      : [];
  return {
    ...trip, coverImageUrl: resource(trip.coverImageUrl), attachments: attachments(trip.attachments),
    travelers: trip.travelers.map(row => ({ ...row, email: null })),
    days: trip.days.map(day => ({ ...day, items: day.items.map(item => ({ ...item, imageUrl: resource(item.imageUrl), links: links(item.links), attachments: attachments(item.attachments) })) })),
    bookings: trip.bookings.filter(row => row.status === "ACTIVE").map(row => ({
      ...row,
      rooms: options.includeRoomAssignments
        ? row.rooms?.map(room => ({ ...room }))
        : options.includeRoomCosts
          ? row.rooms?.map(room => ({ ...room, costId: options.includeCosts || options.includeBookingCosts ? room.costId : null, travelerIds: [] }))
          : undefined,
      imageUrl: resource(row.imageUrl),
      links: links(row.links),
      attachments: attachments(row.attachments),
    })),
    moneyEntries: visibleCosts.map(row => ({ ...row, payerId: null, payerName: null, shares: [], payments: [], attachments: attachments(row.attachments) })),
  };
}
