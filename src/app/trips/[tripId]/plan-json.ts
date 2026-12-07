import JSON5 from "json5";
import { addCalendarDays } from "@/lib/trip-dates";
import type { AttachmentRecord, LinkRecord, TripRecord } from "./types";

export const MAX_TRIP_PLAN_CHARS = 450_000;

function readDocument<T>(source: string, parse: (text: string) => T) {
  const text = source.trim();
  try {
    return { data: parse(text), wrapped: false };
  } catch (error) {
    const blocks = [...text.matchAll(/```(?:json[5c]?)?[ \t]*\r?\n([\s\S]*?)```/gi)];
    if (blocks.length !== 1) throw error;
    return { data: parse(blocks[0][1]), wrapped: true };
  }
}

export function readTripPlan(source: string): unknown {
  return readDocument(source, JSON.parse).data;
}

type PlanObject = Record<string, unknown>;

function isPlanObject(value: unknown): value is PlanObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function planObjects(value: unknown): PlanObject[] {
  return Array.isArray(value) ? value.filter(isPlanObject) : [];
}

function renameField(row: PlanObject, field: string, aliases: string[]) {
  if (Object.hasOwn(row, field)) return false;
  const present = aliases.filter((alias) => Object.hasOwn(row, alias));
  if (present.length !== 1) return false;
  row[field] = row[present[0]];
  delete row[present[0]];
  return true;
}

function repairTravelerList(row: PlanObject, aliases = ["travelerIds"]) {
  const renamed = renameField(row, "travelers", aliases);
  // A single reference and the reserved "all" value are distinct.
  if (typeof row.travelers !== "string" || !row.travelers.trim() || row.travelers === "all") return renamed;
  row.travelers = [row.travelers];
  return true;
}

function repairPlanFields(plan: unknown) {
  if (!isPlanObject(plan)) return false;
  const fields = ["version", "trip", "travelers", "people", "users", "days", "bookings", "stops", "costs", "remove"];
  if (!Object.keys(plan).every((key) => fields.includes(key))) return false;
  if (Object.hasOwn(plan, "version") && plan.version !== 1 && plan.version !== "1") return false;

  let changed = renameField(plan, "travelers", ["people", "users"]);
  if (plan.version === "1" || (!Object.hasOwn(plan, "version") && Object.keys(plan).length > 0)) {
    plan.version = 1;
    changed = true;
  }
  for (const row of [...planObjects(plan.days), ...planObjects(plan.stops), ...planObjects(plan.bookings), ...planObjects(plan.costs)]) {
    if (repairTravelerList(row)) changed = true;
  }
  for (const booking of planObjects(plan.bookings)) {
    for (const room of planObjects(booking.rooms)) {
      if (repairTravelerList(room, ["travelerIds", "guests"])) changed = true;
      if (renameField(room, "cost", ["costId"])) changed = true;
    }
  }
  for (const cost of planObjects(plan.costs)) {
    if (renameField(cost, "payer", ["payerId"])) changed = true;
    for (const payment of planObjects(cost.payments)) {
      if (renameField(payment, "payer", ["payerId"])) changed = true;
    }
  }
  return changed;
}

export function prepareTripPlan(source: string): { plan: unknown; repairedSource?: string } {
  const { data, wrapped } = readDocument(source, (text) => {
    try {
      return { plan: JSON.parse(text) as unknown, relaxed: false };
    } catch {
      return { plan: JSON5.parse<unknown>(text), relaxed: true };
    }
  });
  const { plan, relaxed } = data;
  const repairedFields = repairPlanFields(plan);
  if (!wrapped && !relaxed && !repairedFields) return { plan };

  const finiteNumbers = (_key: string, value: unknown) => {
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error("A number is outside the JSON range.");
    return value;
  };
  const formatted = JSON.stringify(plan, finiteNumbers, 2);
  return { plan, repairedSource: formatted.length <= MAX_TRIP_PLAN_CHARS ? formatted : JSON.stringify(plan, finiteNumbers) };
}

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
      rooms: booking.rooms?.map(({ id, title, startDate, endDate, costId, travelerIds }) => ({
        id, title, startDate, endDate, cost: costId, travelers: travelerIds,
      })),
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
