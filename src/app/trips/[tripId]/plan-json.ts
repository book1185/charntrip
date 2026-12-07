import { addCalendarDays } from "@/lib/trip-dates";
import type { AttachmentRecord, LinkRecord, TripRecord } from "./types";

function exportLinks(links: LinkRecord[]) {
  return links.map(({ label, url }) => ({ label, url }));
}

function exportAttachments(attachments: AttachmentRecord[]) {
  return attachments.map(({ fileName, name, contentType, sizeBytes, position }) => ({ fileName, name, contentType, sizeBytes, position }));
}

export function exportTripPlan(trip: TripRecord) {
  return JSON.stringify({
    version: 1,
    trip: { title: trip.title, location: trip.location, currency: trip.currency, coverImageUrl: trip.coverImageUrl, attachments: exportAttachments(trip.attachments) },
    travelers: trip.travelers.map(({ id, name, email }) => ({ id, name, email })),
    days: trip.days.map(({ date, title, route, travelerIds, items, bookings }) => ({
      date, title, route, travelers: travelerIds,
      order: [
        ...items.map(({ id, position }) => ({ ref: `stop:${id}`, position })),
        ...bookings.map(({ id, position }) => ({ ref: `booking:${id}`, position })),
      ].sort((a, b) => a.position - b.position).map(({ ref }) => ref),
    })),
    bookings: trip.bookings.map((booking) => ({
      id: booking.id, kind: booking.kind, icon: booking.icon, status: booking.status, title: booking.title,
      vendor: booking.vendor, location: booking.location, googleMapsUrl: booking.googleMapsUrl, imageUrl: booking.imageUrl,
      returnLocation: booking.returnLocation, returnGoogleMapsUrl: booking.returnGoogleMapsUrl,
      startDate: booking.startDate, endDate: booking.endDate, startTime: booking.startTime, endTime: booking.endTime,
      billableDays: booking.billableDays, notes: booking.notes, travelers: booking.travelerIds, links: exportLinks(booking.links), attachments: exportAttachments(booking.attachments),
    })),
    stops: trip.days.flatMap(({ date, items }) => items.map((item) => ({
      id: item.id, date, title: item.title, category: item.category, icon: item.icon ?? "DEFAULT", startTime: item.startTime, endTime: item.endTime,
      endDate: item.endDayOffset ? addCalendarDays(date, item.endDayOffset) : null,
      startTimeZone: item.startTimeZone, endTimeZone: item.endTimeZone,
      location: item.location, googleMapsUrl: item.googleMapsUrl, origin: item.origin, destination: item.destination,
      originGoogleMapsUrl: item.originGoogleMapsUrl, destinationGoogleMapsUrl: item.destinationGoogleMapsUrl,
      transportMode: item.transportMode ?? undefined,
      transportModeOther: item.transportModeOther ?? undefined,
      driveDurationMinutes: item.driveDurationMinutes ?? undefined,
      driveDistanceKm: item.driveDistanceKm ?? undefined,
      driveBufferMinutes: item.driveBufferMinutes ?? undefined,
      notes: item.notes, imageUrl: item.imageUrl, transportBooking: item.transportBookingId,
      travelers: item.attendanceMode === "FOLLOW_DAY" ? null : item.travelerIds,
      links: exportLinks(item.links), attachments: exportAttachments(item.attachments),
    }))),
    costs: trip.moneyEntries.map((entry) => ({
      id: entry.id, title: entry.title, amount: entry.unitPrice ? undefined : entry.amount, perTraveler: entry.unitPrice ?? undefined, currency: entry.currency, category: entry.category,
      scope: entry.scope, stage: entry.stage, splitMode: entry.splitMode, followsAttendance: entry.followsContext,
      date: entry.itemId || entry.bookingId ? null : entry.dayDate, stop: entry.itemId, booking: entry.bookingId,
      travelers: entry.shares.map(({ travelerId }) => travelerId),
      shares: entry.unitPrice ? undefined : Object.fromEntries(entry.shares.map(({ travelerId, amount }) => [travelerId, amount])),
      payer: entry.payerId, paymentStatus: entry.paymentStatus,
      payments: entry.payments.map(({ amount, payerId, paidAt, note }) => ({ amount, payer: payerId, paidAt, note })),
      attachments: exportAttachments(entry.attachments),
    })),
  }, null, 2);
}
