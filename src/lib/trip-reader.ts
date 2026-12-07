import "server-only";
import { getPrismaClient } from "@/lib/prisma";
import { defaultBookingIcon } from "@/lib/booking-icons";
import type { Prisma } from "@/generated/prisma/client";
import type { AttachmentRecord, TripRecord } from "@/app/trips/[tripId]/types";
function dateKey(date: Date | null) { return date?.toISOString().slice(0, 10) ?? null; }
export async function loadPlannerTrip(where: Prisma.TripWhereInput) {
  const db = getPrismaClient();
  const trip = await db.trip.findFirst({
    where,
    include: {
      days: {
        orderBy: { date: "asc" },
        include: {
          attendances: { include: { traveler: { select: { id: true } } } },
          items: {
            orderBy: [{ position: "asc" }, { startTime: "asc" }],
            include: {
              participants: { include: { traveler: { select: { id: true } } } },
              links: { orderBy: { position: "asc" } },
            },
          },
          bookingDays: { orderBy: { position: "asc" }, select: { bookingId: true, position: true } },
        },
      },
      travelers: { orderBy: [{ position: "asc" }, { name: "asc" }] },
      bookings: {
        orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
        include: {
          participants: { include: { traveler: { select: { id: true } } } },
          links: { orderBy: { position: "asc" } },
          days: { select: { dayId: true } },
          rooms: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { occupants: { select: { travelerId: true } } } },
        },
      },
      moneyEntries: {
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        include: {
          day: { select: { date: true } },
          payer: { select: { id: true, name: true } },
          shares: { include: { traveler: { select: { id: true, name: true } } } },
          payments: {
            orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
            include: { payer: { select: { id: true, name: true } } },
          },
        },
      },
      attachments: { orderBy: [{ ownerType: "asc" }, { ownerId: "asc" }, { position: "asc" }] },
    },
  });

  if (!trip) return null;
  const attachmentsByOwner = new Map<string, AttachmentRecord[]>();
  for (const attachment of trip.attachments) {
    const key = `${attachment.ownerType}:${attachment.ownerId}`;
    const rows = attachmentsByOwner.get(key) ?? [];
    rows.push({
      fileName: attachment.fileName,
      name: attachment.name,
      url: `/api/trips/${encodeURIComponent(trip.id)}/files/${encodeURIComponent(attachment.fileName)}`,
      contentType: attachment.contentType,
      sizeBytes: attachment.sizeBytes,
      position: attachment.position,
    });
    attachmentsByOwner.set(key, rows);
  }
  const ownerAttachments = (ownerType: string, ownerId: string) => attachmentsByOwner.get(`${ownerType}:${ownerId}`) ?? [];

  const plannerTrip: TripRecord = {
    id: trip.id,
    title: trip.title,
    location: trip.location,
    currency: trip.currency,
    startsOn: dateKey(trip.startsOn),
    endsOn: dateKey(trip.endsOn),
    coverImageUrl: trip.coverImageUrl,
    attachments: ownerAttachments("TRIP", trip.id),
    days: trip.days.map((day) => ({
      id: day.id,
      date: dateKey(day.date)!,
      title: day.title,
      route: day.route,
      position: day.position,
      travelerIds: day.attendances.map((entry) => entry.traveler.id),
      items: day.items.map((item) => ({
        id: item.id,
        dayId: item.dayId,
        title: item.title,
        category: item.category,
        icon: item.icon,
        startTime: item.startTime,
        endTime: item.endTime,
        endDayOffset: item.endDayOffset,
        startTimeZone: item.startTimeZone,
        endTimeZone: item.endTimeZone,
        location: item.location,
        googleMapsUrl: item.googleMapsUrl,
        origin: item.origin,
        destination: item.destination,
        originGoogleMapsUrl: item.originGoogleMapsUrl,
        destinationGoogleMapsUrl: item.destinationGoogleMapsUrl,
        transportMode: item.transportMode,
        transportModeOther: item.transportModeOther,
        driveDurationMinutes: item.driveDurationMinutes,
        driveDistanceKm: item.driveDistanceKm,
        driveBufferMinutes: item.driveBufferMinutes,
        notes: item.notes,
        imageUrl: item.imageUrl,
        transportBookingId: item.transportBookingId,
        attendanceMode: item.attendanceMode,
        position: item.position,
        travelerIds: item.participants.map((entry) => entry.traveler.id),
        links: item.links.map((link) => ({ id: link.id, label: link.label, url: link.url, position: link.position })),
        attachments: ownerAttachments("STOP", item.id),
      })),
      bookings: day.bookingDays.map((entry) => ({ id: entry.bookingId, position: entry.position })),
    })),
    travelers: trip.travelers.map((traveler) => ({
      id: traveler.id,
      name: traveler.name,
      email: traveler.email,
      color: traveler.color,
      position: traveler.position,
    })),
    bookings: trip.bookings.map((booking) => ({
      id: booking.id,
      kind: booking.kind,
      icon: booking.icon ?? defaultBookingIcon(booking.kind),
      status: booking.status,
      title: booking.title,
      vendor: booking.vendor,
      location: booking.location,
      googleMapsUrl: booking.googleMapsUrl,
      returnLocation: booking.returnLocation,
      returnGoogleMapsUrl: booking.returnGoogleMapsUrl,
      imageUrl: booking.imageUrl,
      startDate: dateKey(booking.startDate)!,
      endDate: dateKey(booking.endDate)!,
      startTime: booking.startTime,
      endTime: booking.endTime,
      billableDays: booking.billableDays,
      notes: booking.notes,
      travelerIds: booking.participants.map((entry) => entry.traveler.id),
      links: booking.links.map((link) => ({ id: link.id, label: link.label, url: link.url, position: link.position })),
      attachments: ownerAttachments("BOOKING", booking.id),
      dayIds: booking.days.map((entry) => entry.dayId),
      rooms: booking.rooms.map((room) => ({
        id: room.id,
        title: room.title,
        startDate: dateKey(room.startDate),
        endDate: dateKey(room.endDate),
        costId: room.costId,
        travelerIds: room.occupants.map(({ travelerId }) => travelerId),
      })),
    })),
    moneyEntries: trip.moneyEntries.map((entry) => ({
      id: entry.id,
      dayId: entry.dayId,
      dayDate: dateKey(entry.day?.date ?? null),
      bookingId: entry.bookingId,
      itemId: entry.itemId,
      title: entry.title,
      category: entry.category,
      amount: entry.amount.toString(),
      unitPrice: entry.unitPrice?.toString() ?? null,
      currency: entry.currency,
      scope: entry.scope,
      stage: entry.stage,
      splitMode: entry.splitMode,
      paymentStatus: entry.paymentStatus,
      payerId: entry.payerId,
      payerName: entry.payer?.name ?? null,
      followsContext: entry.followsContext,
      position: entry.position,
      shares: entry.shares.map((share) => ({ travelerId: share.traveler.id, travelerName: share.traveler.name, amount: share.amount.toString() })),
      payments: entry.payments.map((payment) => ({
        id: payment.id,
        amount: payment.amount.toString(),
        payerId: payment.payerId,
        payerName: payment.payer?.name ?? null,
        paidAt: dateKey(payment.paidAt),
        note: payment.note,
      })),
      attachments: ownerAttachments("COST", entry.id),
    })),
  };

  return { trip, plannerTrip };
}
