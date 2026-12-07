"use server";

import { revalidatePath } from "next/cache";
import { getCurrentAccount } from "@/lib/accounts";
import { getPrismaClient } from "@/lib/prisma";
import { Prisma as PrismaRuntime } from "@/generated/prisma/client";
import type { Prisma } from "@/generated/prisma/client";
import {
  AttachmentOwnerType,
  AttendanceMode,
  BookingIcon as BookingIconEnum,
  BookingKind,
  BookingStatus,
  ItemCategory,
  TransportMode,
  PaymentStatus,
  CostScope,
  CostStage,
  CostSplitMode,
  MoneyCategory,
} from "@/generated/prisma/enums";
import { deleteTripFileObject, deleteTripImageObject } from "@/lib/supabase-storage";
import { MAX_TRIP_FILE_BYTES, TRIP_FILE_TYPES } from "@/lib/trip-file-types";
import { parseCurrency } from "@/lib/currency";
import { defaultBookingIcon, isBookingIcon } from "@/lib/booking-icons";
import { normalizeGoogleMapsUrl } from "@/lib/google-maps";
import { dateKey, dateRangeKeys as getDateKeys, dayOffset, itineraryDateKeys, MAX_TRIP_DAYS as MAX_DAYS, parseDateKey as dateFromKey, shiftDate } from "@/lib/trip-dates";
import { validateStopTiming, validTimeZone } from "@/lib/stop-timing";
import { stayRoomCostTitle } from "./planner-money";
import { MAX_TRIP_PLAN_CHARS, readTripPlan } from "./plan-json";
import type { ActionResult } from "./types";
import { getEditableTrip } from "@/lib/trip-access";
import { isPhotoResourceUrl, MAX_PHOTO_URLS } from "@/lib/resource-urls";

type LinkInput = { label: string; url: string };
type FileAttachmentInput = { fileName: string; name: string; contentType: string; sizeBytes: number; position: number };

class AttachmentValidationError extends Error {}

class TripRangeError extends Error {}

class TripDatesConfirmation extends Error {
  constructor(readonly missingDates: string[]) { super("Confirm the extra itinerary dates."); }
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanIds(value: unknown) {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && id.length > 0))] : [];
}

function isValidImageUrl(value: string, tripId: string) {
  try {
    if (/^https?:$/.test(new URL(value).protocol)) return true;
  } catch {
    // Uploaded images use a private same-origin route scoped to their trip.
  }
  const prefix = `/api/trips/${encodeURIComponent(tripId)}/images/`;
  return value.startsWith(prefix) && /^[0-9a-f-]{36}\.(?:avif|gif|jpg|png|webp)$/.test(value.slice(prefix.length));
}

function parseLinks(value: unknown): LinkInput[] | null {
  if (typeof value !== "string" || !value.trim()) return [];
  const links: LinkInput[] = [];
  const lines = value.split("\n").map((entry) => entry.trim()).filter(Boolean);
  if (lines.length > 15) return null;
  for (const line of lines) {
    const separator = line.indexOf("|");
    const label = separator >= 0 ? line.slice(0, separator).trim() : "";
    const rawUrl = (separator >= 0 ? line.slice(separator + 1) : line).trim();
    const relativePath = rawUrl.startsWith("/") && !rawUrl.startsWith("//");
    try {
      const parsed = relativePath ? new URL(rawUrl, "https://example.invalid") : new URL(rawUrl);
      if (!/^https?:$/.test(parsed.protocol)) return null;
      const url = relativePath ? `${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.toString();
      const fallbackLabel = relativePath
        ? decodeURIComponent(parsed.pathname.split("/").filter(Boolean).at(-1) ?? "") || "File"
        : parsed.hostname;
      links.push({ label: (label || fallbackLabel).slice(0, 80), url: url.slice(0, 1000) });
    } catch {
      return null;
    }
  }
  return links;
}

function parseAttachments(value: unknown): FileAttachmentInput[] | null | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > 60_000) return null;
  let decoded: unknown;
  try {
    decoded = JSON.parse(value);
  } catch {
    return null;
  }
  if (!Array.isArray(decoded) || decoded.length > 30) return null;
  const attachments: FileAttachmentInput[] = [];
  const seen = new Set<string>();
  for (const [position, value] of decoded.entries()) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const row = value as Record<string, unknown>;
    const fileName = cleanText(row.fileName, 64).toLowerCase();
    const contentType = cleanText(row.contentType, 120).toLowerCase();
    const fileType = (TRIP_FILE_TYPES as Record<string, string>)[contentType];
    const sizeBytes = row.sizeBytes;
    const name = cleanText(row.name, 180).replace(/[\\/\u0000-\u001f\u007f]/g, "");
    if (!fileType || !/^[0-9a-f-]{36}\.[a-z0-9]+$/.test(fileName) || !fileName.endsWith(`.${fileType}`)
      || !name || !Number.isSafeInteger(sizeBytes) || Number(sizeBytes) < 1 || Number(sizeBytes) > MAX_TRIP_FILE_BYTES || seen.has(fileName)) return null;
    seen.add(fileName);
    attachments.push({ fileName, name, contentType, sizeBytes: Number(sizeBytes), position });
  }
  return attachments;
}

async function syncTripAttachments(
  tx: Prisma.TransactionClient,
  tripId: string,
  ownerType: AttachmentOwnerType,
  ownerId: string,
  attachments: FileAttachmentInput[],
) {
  const previous = await tx.tripAttachment.findMany({
    where: { tripId, ownerType, ownerId },
    select: { fileName: true },
  });
  const requestedNames = attachments.map(({ fileName }) => fileName);
  if (requestedNames.length) {
    const existingNames = await tx.tripAttachment.findMany({
      where: { tripId, fileName: { in: requestedNames } },
      select: { fileName: true, ownerType: true, ownerId: true },
    });
    if (existingNames.some((entry) => entry.ownerType !== ownerType || entry.ownerId !== ownerId)) {
      throw new AttachmentValidationError("A file is already attached to something else in this trip.");
    }
  }

  const keep = new Set(requestedNames);
  const removed = previous.map(({ fileName }) => fileName).filter((fileName) => !keep.has(fileName));
  if (removed.length) await tx.tripAttachment.deleteMany({ where: { tripId, ownerType, ownerId, fileName: { in: removed } } });
  for (const attachment of attachments) {
    await tx.tripAttachment.upsert({
      where: { tripId_fileName: { tripId, fileName: attachment.fileName } },
      create: { tripId, ownerType, ownerId, ...attachment },
      update: { name: attachment.name, contentType: attachment.contentType, sizeBytes: attachment.sizeBytes, position: attachment.position },
    });
  }
  return removed;
}

async function removeStoredTripFiles(tripId: string, fileNames: string[]) {
  if (!fileNames.length) return;
  await Promise.allSettled(fileNames.map((fileName) => deleteTripFileObject(tripId, fileName)));
}

function parseMoney(value: unknown) {
  if (value === "" || value === null || value === undefined) return { cents: null as number | null, valid: true };
  const raw = String(value).trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(raw)) return { cents: null, valid: false };
  const [whole, fraction = ""] = raw.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return { cents: Number.isSafeInteger(cents) ? cents : null, valid: Number.isSafeInteger(cents) };
}

type ParsedMoneyPayment = { amountCents: number; payerId: string | null; paidAt: Date | null; note: string | null };

function parseMoneyPayments(value: unknown, validPayerIds: Set<string>): { payments: ParsedMoneyPayment[] } | { error: string } {
  if (value === undefined) return { payments: [] };
  if (!Array.isArray(value) || value.length > 50) return { error: "Add up to 50 payment records." };
  const payments: ParsedMoneyPayment[] = [];
  let totalCents = 0;
  for (const candidate of value) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return { error: "Check each payment record." };
    const row = candidate as Record<string, unknown>;
    const amount = parseMoney(row.amount);
    if (!amount.valid || amount.cents === null || amount.cents <= 0) return { error: "Each payment needs an amount greater than zero." };
    const rawPayerId = typeof row.payerId === "string" ? row.payerId : "";
    if (rawPayerId && !validPayerIds.has(rawPayerId)) return { error: "Choose a payer from this trip." };
    const rawDate = typeof row.paidAt === "string" ? row.paidAt : "";
    const paidAt = rawDate ? dateFromKey(rawDate) : null;
    if (rawDate && !paidAt) return { error: "Choose a valid payment date." };
    totalCents += amount.cents;
    if (!Number.isSafeInteger(totalCents) || totalCents > 999_999_999_999) return { error: "The payment total is above the supported amount." };
    payments.push({
      amountCents: amount.cents,
      payerId: rawPayerId || null,
      paidAt,
      note: cleanText(row.note, 240) || null,
    });
  }
  return { payments };
}

function statusFromPayments(totalCents: number, fallback: PaymentStatus, payments: ParsedMoneyPayment[]) {
  if (!payments.length) return fallback;
  const paidCents = payments.reduce((sum, payment) => sum + payment.amountCents, 0);
  return paidCents >= totalCents ? PaymentStatus.PAID : paidCents > 0 ? PaymentStatus.PARTIAL : PaymentStatus.UNPAID;
}

function payerFromPayments(fallback: string | null, payments: ParsedMoneyPayment[]) {
  if (!payments.length) return fallback;
  const payerIds = [...new Set(payments.map((payment) => payment.payerId).filter((id): id is string => id !== null))];
  return payerIds.length === 1 && payments.every((payment) => payment.payerId === payerIds[0]) ? payerIds[0] : null;
}

async function writableTrip(tripId: string) {
  const user = await getCurrentAccount();
  if (!user) return { error: "Sign in to make changes." } as const;
  const trip = await getEditableTrip(tripId, user.id);
  return trip ? { user, trip } as const : { error: "This trip is not available to your account." } as const;
}

function withTransaction<T>(tx: Prisma.TransactionClient | undefined, run: (db: Prisma.TransactionClient) => Promise<T>) {
  return tx ? run(tx) : getPrismaClient().$transaction(run);
}

function refresh(tripId: string) {
  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
}

async function updateTripBounds(tx: Prisma.TransactionClient, tripId: string) {
  const [first, last] = await Promise.all([
    tx.tripDay.findFirst({ where: { tripId }, orderBy: { date: "asc" }, select: { date: true } }),
    tx.tripDay.findFirst({ where: { tripId }, orderBy: { date: "desc" }, select: { date: true } }),
  ]);
  await tx.trip.update({ where: { id: tripId }, data: { startsOn: first?.date ?? null, endsOn: last?.date ?? null } });
}

async function createMissingDays(tx: Prisma.TransactionClient, tripId: string, start: Date, end: Date, confirmAdd = true) {
  await tx.$queryRaw`SELECT "id" FROM "Trip" WHERE "id" = ${tripId} FOR UPDATE`;
  const existing = await tx.tripDay.findMany({
    where: { tripId },
    select: { id: true, date: true, attendances: { select: { travelerId: true } } },
    orderBy: { date: "asc" },
  });
  const existingByDate = new Map(existing.map(({ id, date }) => [dateKey(date), id]));
  const dates = itineraryDateKeys(start, end, existing[0]?.date, existing.at(-1)?.date);
  if (!dates) throw new TripRangeError(`Trips can span up to ${MAX_DAYS} consecutive days.`);
  const missing = dates.filter((key) => !existingByDate.has(key));
  if (missing.length && !confirmAdd) throw new TripDatesConfirmation(missing);
  if (!missing.length) return existingByDate;

  const created = await tx.tripDay.createManyAndReturn({
    data: missing.map((key) => ({ tripId, date: dateFromKey(key)! })),
    select: { id: true, date: true },
  });
  const attendance = created.flatMap(({ id, date }) => {
    const previous = existing.findLast((day) => day.date < date);
    const template = previous ?? existing[0];
    existingByDate.set(dateKey(date), id);
    return (template?.attendances ?? []).map(({ travelerId }) => ({ dayId: id, travelerId }));
  });
  if (attendance.length) await tx.dayAttendance.createMany({ data: attendance });
  const bookings = await tx.booking.findMany({
    where: { tripId, startDate: { lte: dateFromKey(missing.at(-1)!)! }, endDate: { gte: dateFromKey(missing[0])! } },
    orderBy: [{ startDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: { id: true, startDate: true, endDate: true },
  });
  const bookingDays = created.flatMap(({ id, date }) =>
    bookings.filter(({ startDate, endDate }) => startDate <= date && date <= endDate)
      .map((booking, position) => ({ bookingId: booking.id, dayId: id, position })),
  );
  if (bookingDays.length) await tx.bookingDay.createMany({ data: bookingDays });
  await tx.$executeRaw`
    UPDATE "TripDay" AS day SET "position" = ordered.position
    FROM (
      SELECT id, (ROW_NUMBER() OVER (ORDER BY "date") - 1)::integer AS position
      FROM "TripDay" WHERE "tripId" = ${tripId}
    ) AS ordered
    WHERE day.id = ordered.id AND day."position" <> ordered.position
  `;
  await updateTripBounds(tx, tripId);
  return existingByDate;
}

async function validTravelerIds(tripId: string, ids: string[], db: Prisma.TransactionClient = getPrismaClient()) {
  if (!ids.length) return [] as string[];
  const travelers = await db.traveler.findMany({ where: { tripId, id: { in: ids } }, select: { id: true } });
  return travelers.map((traveler) => traveler.id);
}

async function updateTripInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, input: { title: string; location?: string; currency?: string; coverImageUrl?: string; attachments?: string }): Promise<ActionResult> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const title = cleanText(input.title, 100);
  const location = cleanText(input.location, 120);
  const coverImageUrl = cleanText(input.coverImageUrl, 1000);
  const attachments = parseAttachments(input.attachments);
  if (!title) return { ok: false, fieldErrors: { title: "Add a trip name." } };
  let currency: string | undefined;
  if (input.currency !== undefined) {
    const saved = await (tx ?? getPrismaClient()).trip.findUnique({ where: { id: tripId }, select: { currency: true } });
    if (input.currency !== saved?.currency) {
      const selected = parseCurrency(input.currency);
      if (!selected) return { ok: false, fieldErrors: { currency: "Choose a currency like THB or JPY." } };
      currency = selected;
    }
  }
  if (coverImageUrl && !isValidImageUrl(coverImageUrl, tripId)) return { ok: false, fieldErrors: { coverImageUrl: "Enter a full image URL." } };
  if (attachments === null) return { ok: false, fieldErrors: { attachments: "Check the attached files and try again." } };
  let removedFiles: string[] = [];
  try {
    removedFiles = await withTransaction(tx, async (innerTx) => {
      const removed = attachments === undefined ? [] : await syncTripAttachments(innerTx, tripId, AttachmentOwnerType.TRIP, tripId, attachments);
      await innerTx.trip.update({ where: { id: tripId }, data: { title, location: location || null, currency: currency ?? undefined, coverImageUrl: coverImageUrl || null } });
      return removed;
    });
  } catch (error) {
    if (error instanceof AttachmentValidationError) return { ok: false, fieldErrors: { attachments: error.message } };
    throw error;
  }
  if (!tx) {
    refresh(tripId);
    await removeStoredTripFiles(tripId, removedFiles);
  }
  return { ok: true };
}

async function addTripDatesInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, startKey: string, endKey?: string): Promise<ActionResult & { dayId?: string }> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const start = dateFromKey(startKey);
  if (!start) return { ok: false, fieldErrors: { startDate: "Choose a valid start date." } };
  const end = endKey ? dateFromKey(endKey) : start;
  if (!end || end < start) return { ok: false, fieldErrors: { endDate: "Choose an end date on or after the start date." } };
  const dateKeys = getDateKeys(start, end);
  if (!dateKeys) return { ok: false, fieldErrors: { endDate: `Trips can span up to ${MAX_DAYS} consecutive days.` } };
  try {
    const days = await withTransaction(tx, (db) => createMissingDays(db, tripId, start, end));
    if (!tx) refresh(tripId);
    return { ok: true, dayId: days.get(startKey) };
  } catch (error) {
    if (error instanceof TripRangeError) return { ok: false, fieldErrors: { endDate: error.message } };
    throw error;
  }
}

async function updateDayInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, dayId: string, input: { title?: string; route?: string }): Promise<ActionResult> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const day = await (tx ?? getPrismaClient()).tripDay.findFirst({ where: { id: dayId, tripId }, select: { id: true } });
  if (!day) return { ok: false, error: "This day is not part of the trip." };
  await (tx ?? getPrismaClient()).tripDay.update({ where: { id: dayId }, data: { title: cleanText(input.title, 120) || null, route: cleanText(input.route, 160) || null } });
  if (!tx) refresh(tripId);
  return { ok: true };
}

async function saveAttendanceInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, days: string | string[], travelerIdsInput: string[]): Promise<ActionResult> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const dayIds = cleanIds(typeof days === "string" ? [days] : days);
  if (!dayIds.length || dayIds.length > MAX_DAYS) return { ok: false, error: "Choose days on this trip." };
  const saved = await withTransaction(tx, async (db) => {
    // Serialize overlapping roster edits, including days with no attendance records yet.
    await db.$queryRaw`SELECT "id" FROM "Trip" WHERE "id" = ${tripId} FOR UPDATE`;
    const count = await db.tripDay.count({ where: { tripId, id: { in: dayIds } } });
    if (count !== dayIds.length) return false;
    const travelerIds = await validTravelerIds(tripId, cleanIds(travelerIdsInput), db);
    await db.dayAttendance.deleteMany({ where: { dayId: { in: dayIds } } });
    if (travelerIds.length) {
      await db.dayAttendance.createMany({ data: dayIds.flatMap((dayId) => travelerIds.map((travelerId) => ({ dayId, travelerId }))) });
    }
    return true;
  });
  if (!saved) return { ok: false, error: "One or more selected days are no longer on this trip." };
  if (!tx) refresh(tripId);
  return { ok: true };
}

async function saveTravelerInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, nameInput: string, emailInput: string, dayIdsInput: string[], travelerId?: string): Promise<ActionResult & { id?: string }> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const name = cleanText(nameInput, 80);
  const email = cleanText(emailInput, 254).toLowerCase();
  if (!name) return { ok: false, fieldErrors: { name: "Add a traveler name." } };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, fieldErrors: { email: "Enter a valid email address." } };
  const requestedDays = cleanIds(dayIdsInput);
  const result = await withTransaction(tx, async (db) => {
    await db.$queryRaw`SELECT "id" FROM "Trip" WHERE "id" = ${tripId} FOR UPDATE`;
    const days = await db.tripDay.findMany({ where: { tripId, id: { in: requestedDays } }, select: { id: true } });
    if (days.length !== requestedDays.length) return { ok: false, error: "One or more selected days are no longer on this trip." };
    let id: string;
    if (travelerId) {
      const updated = await db.traveler.updateMany({ where: { id: travelerId, tripId }, data: { name, email: email || null } });
      if (!updated.count) return { ok: false, error: "This traveler is no longer on this trip." };
      id = travelerId;
      await db.dayAttendance.deleteMany({ where: { travelerId: id, day: { tripId } } });
    } else {
      const max = await db.traveler.aggregate({ where: { tripId }, _max: { position: true } });
      const created = await db.traveler.create({
        data: { tripId, name, email: email || null, position: (max._max.position ?? -1) + 1 },
        select: { id: true },
      });
      id = created.id;
    }
    if (days.length) await db.dayAttendance.createMany({ data: days.map((day) => ({ dayId: day.id, travelerId: id })) });
    return { ok: true, id };
  });
  if (!tx && result.ok) refresh(tripId);
  return result;
}

function validTime(value: unknown) {
  if (value === "" || value === null || value === undefined) return null;
  return typeof value === "string" && TIME_PATTERN.test(value) ? value : false;
}

function optionalNumber(value: unknown): number | null | false {
  if (value === "" || value === null || value === undefined) return null;
  if (typeof value !== "number" && typeof value !== "string") return false;
  if (typeof value === "string" && !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : false;
}

async function saveItemInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, input: {
  id?: string; dayId: string; title: string; category: string; icon?: string; startTime?: string; endTime?: string;
  endDate?: string; startTimeZone?: string; endTimeZone?: string;
  location?: string; googleMapsUrl?: string; origin?: string; destination?: string; originGoogleMapsUrl?: string; destinationGoogleMapsUrl?: string; transportMode?: string; transportModeOther?: string; notes?: string; imageUrl?: string; attachments?: string;
  attendanceMode?: string; travelerIds?: string[]; links?: string; transportBookingId?: string;
  driveDurationMinutes?: string | number; driveDistanceKm?: string | number; driveBufferMinutes?: string | number; insertAfterRef?: string;
}): Promise<ActionResult & { id?: string }> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const title = cleanText(input.title, 140);
  if (!title) return { ok: false, fieldErrors: { title: "Add a stop name." } };
  const db = tx ?? getPrismaClient();
  const day = await db.tripDay.findFirst({ where: { id: input.dayId, tripId }, select: { date: true } });
  if (!day) return { ok: false, fieldErrors: { dayId: "Choose a day on this trip." } };
  const category = Object.values(ItemCategory).includes(input.category as ItemCategory) ? input.category as ItemCategory : ItemCategory.ACTIVITY;
  const existing = input.id ? await db.itineraryItem.findFirst({
    where: { id: input.id, tripId },
    select: { id: true, dayId: true, endDayOffset: true, startTimeZone: true, endTimeZone: true, icon: true, attendanceMode: true },
  }) : null;
  if (input.id && !existing) return { ok: false, error: "This stop is no longer available." };
  const icon = input.icon === undefined ? existing?.icon ?? null
    : input.icon === "DEFAULT" ? null
      : isBookingIcon(input.icon) ? input.icon as BookingIconEnum : undefined;
  if (icon === undefined) return { ok: false, fieldErrors: { icon: "Choose an icon from the list." } };
  const startTime = validTime(input.startTime);
  const endTime = validTime(input.endTime);
  if (startTime === false) return { ok: false, fieldErrors: { startTime: "Use a time like 09:30." } };
  if (endTime === false) return { ok: false, fieldErrors: { endTime: "Use a time like 10:45." } };
  const endDate = input.endDate ? dateFromKey(input.endDate) : day.date;
  if (!endDate) return { ok: false, fieldErrors: { endDate: "Choose a valid end date." } };
  const endDayOffset = input.endDate === undefined ? existing?.endDayOffset ?? 0 : dayOffset(day.date, endDate);
  if (Math.abs(endDayOffset) >= MAX_DAYS) return { ok: false, fieldErrors: { endDate: "Choose an end date within 365 days of the start." } };
  const startTimeZone = input.startTimeZone === undefined ? existing?.startTimeZone ?? null : cleanText(input.startTimeZone, 81) || null;
  const endTimeZone = input.endTimeZone === undefined ? existing?.endTimeZone ?? null : cleanText(input.endTimeZone, 81) || null;
  if (startTimeZone && !validTimeZone(startTimeZone)) return { ok: false, fieldErrors: { startTimeZone: "Choose a valid time zone." } };
  if (endTimeZone && !validTimeZone(endTimeZone)) return { ok: false, fieldErrors: { endTimeZone: "Choose a valid time zone." } };
  const timing = { startTime, endTime, endDayOffset, startTimeZone, endTimeZone };
  const timingErrors = validateStopTiming(dateKey(day.date), timing);
  if (timingErrors) return { ok: false, fieldErrors: timingErrors };
  const transportMode = category === ItemCategory.TRANSPORT && Object.values(TransportMode).includes(input.transportMode as TransportMode)
    ? input.transportMode as TransportMode
    : null;
  const isDrive = transportMode === TransportMode.CAR;
  const driveDurationInput = isDrive ? optionalNumber(input.driveDurationMinutes) : null;
  const driveDistanceInput = isDrive ? optionalNumber(input.driveDistanceKm) : null;
  const driveBufferInput = isDrive ? optionalNumber(input.driveBufferMinutes) : null;
  const driveErrors: Record<string, string> = {};
  if (driveDurationInput === false || (typeof driveDurationInput === "number" && (!Number.isInteger(driveDurationInput) || driveDurationInput < 1 || driveDurationInput > 1440))) {
    driveErrors.driveDurationMinutes = "Enter a driving time from 1 to 1,440 minutes.";
  }
  if (driveDistanceInput === false || (typeof driveDistanceInput === "number" && (driveDistanceInput <= 0 || driveDistanceInput > 20000 || Math.round(driveDistanceInput * 10) !== driveDistanceInput * 10))) {
    driveErrors.driveDistanceKm = "Enter a distance above 0 and up to 20,000 km, using at most one decimal place.";
  }
  if (driveBufferInput === false || (typeof driveBufferInput === "number" && (!Number.isInteger(driveBufferInput) || driveBufferInput < 0 || driveBufferInput > 600))) {
    driveErrors.driveBufferMinutes = "Enter extra time from 0 to 600 minutes.";
  }
  if (Object.keys(driveErrors).length) return { ok: false, fieldErrors: driveErrors };
  const imageUrl = cleanText(input.imageUrl, 1000);
  const attachments = parseAttachments(input.attachments);
  if (imageUrl && !isValidImageUrl(imageUrl, tripId)) return { ok: false, fieldErrors: { imageUrl: "Enter a full image URL." } };
  if (attachments === null) return { ok: false, fieldErrors: { attachments: "Check the attached files and try again." } };
  const links = parseLinks(input.links);
  if (!links) return { ok: false, fieldErrors: { links: "Enter an http(s) URL or a same-site path starting with /." } };
  if (links.filter(({ label, url }) => isPhotoResourceUrl(label, url)).length > MAX_PHOTO_URLS) {
    return { ok: false, fieldErrors: { links: "Use up to 8 image URLs." } };
  }
  const googleMapsUrlInput = cleanText(input.googleMapsUrl, 1000);
  const googleMapsUrl = googleMapsUrlInput ? normalizeGoogleMapsUrl(googleMapsUrlInput) : null;
  if (googleMapsUrlInput && !googleMapsUrl) return { ok: false, fieldErrors: { googleMapsUrl: "Enter a valid Google Maps link." } };
  const originGoogleMapsUrlInput = isDrive ? cleanText(input.originGoogleMapsUrl, 1000) : "";
  const originGoogleMapsUrl = originGoogleMapsUrlInput ? normalizeGoogleMapsUrl(originGoogleMapsUrlInput) : null;
  if (originGoogleMapsUrlInput && !originGoogleMapsUrl) return { ok: false, fieldErrors: { originGoogleMapsUrl: "Enter a valid Google Maps link." } };
  const destinationGoogleMapsUrlInput = isDrive ? cleanText(input.destinationGoogleMapsUrl, 1000) : "";
  const destinationGoogleMapsUrl = destinationGoogleMapsUrlInput ? normalizeGoogleMapsUrl(destinationGoogleMapsUrlInput) : null;
  if (destinationGoogleMapsUrlInput && !destinationGoogleMapsUrl) return { ok: false, fieldErrors: { destinationGoogleMapsUrl: "Enter a valid Google Maps link." } };
  const preserveAttendance = existing && input.attendanceMode === undefined && input.travelerIds === undefined;
  const attendanceMode = preserveAttendance ? existing.attendanceMode
    : input.attendanceMode === AttendanceMode.SELECTED ? AttendanceMode.SELECTED : AttendanceMode.FOLLOW_DAY;
  const travelerIds = attendanceMode === AttendanceMode.SELECTED ? await validTravelerIds(tripId, cleanIds(input.travelerIds), tx) : [];
  const max = await db.$queryRaw<Array<{ max: number | null }>>`SELECT GREATEST((SELECT MAX("position") FROM "ItineraryItem" WHERE "dayId" = ${input.dayId}), (SELECT MAX("position") FROM "BookingDay" WHERE "dayId" = ${input.dayId})) AS max`;
  const transportBookingId = category === ItemCategory.TRANSPORT ? cleanText(input.transportBookingId, 100) || null : null;
  if (transportBookingId && !await db.booking.findFirst({
    where: { id: transportBookingId, tripId, kind: { in: [BookingKind.RENTAL, BookingKind.PASS] } },
    select: { id: true },
  })) return { ok: false, fieldErrors: { transportBookingId: "Choose a rental or pass from this trip." } };
  const data = {
    transportBookingId,
    dayId: input.dayId,
    title,
    category,
    icon,
    ...timing,
    location: cleanText(input.location, 160) || null,
    googleMapsUrl,
    origin: category === ItemCategory.TRANSPORT ? cleanText(input.origin, 160) || null : null,
    destination: category === ItemCategory.TRANSPORT ? cleanText(input.destination, 160) || null : null,
    originGoogleMapsUrl,
    destinationGoogleMapsUrl,
    transportMode,
    transportModeOther: transportMode === TransportMode.OTHER ? cleanText(input.transportModeOther, 80) || null : null,
    driveDurationMinutes: isDrive && typeof driveDurationInput === "number" ? driveDurationInput : null,
    driveDistanceKm: isDrive && typeof driveDistanceInput === "number" ? Math.round(driveDistanceInput * 10) / 10 : null,
    driveBufferMinutes: isDrive && typeof driveBufferInput === "number" ? driveBufferInput : null,
    notes: cleanText(input.notes, 3000) || null,
    imageUrl: imageUrl || null,
    attendanceMode,
  };
  let removedFiles: string[] = [];
  let savedId = "";
  try {
    const result = await withTransaction(tx, async (tx) => {
    let saved: { id: string; startTime: string | null };
    if (existing && existing.dayId !== input.dayId) {
      const [sourceEntries, destinationEntries] = await Promise.all([dayEntries(tx, existing.dayId), dayEntries(tx, input.dayId)]);
      saved = await tx.itineraryItem.update({ where: { id: existing.id }, data: { ...data, position: destinationEntries.length } });
      await tx.moneyEntry.updateMany({ where: { itemId: existing.id, tripId }, data: { dayId: null } });
      await saveEntryPositions(tx, existing.dayId, sourceEntries.filter((entry) => entry.ref !== `item:${existing.id}`));
      await saveEntryPositions(tx, input.dayId, [...destinationEntries, { ref: `item:${saved.id}`, kind: "item", id: saved.id, position: destinationEntries.length, startTime: saved.startTime }]);
    } else if (existing) {
      saved = await tx.itineraryItem.update({ where: { id: existing.id }, data });
    } else {
      saved = await tx.itineraryItem.create({ data: { ...data, tripId, position: (max[0]?.max ?? -1) + 1 } });
      if (input.insertAfterRef) {
        const entries = await dayEntries(tx, input.dayId);
        const newEntryIndex = entries.findIndex((entry) => entry.ref === `item:${saved.id}`);
        if (newEntryIndex >= 0) entries.splice(newEntryIndex, 1);
        const insertionIndex = entries.findIndex((entry) => entry.ref === input.insertAfterRef);
        if (insertionIndex >= 0) {
          entries.splice(insertionIndex + 1, 0, { ref: `item:${saved.id}`, kind: "item", id: saved.id, position: insertionIndex + 1, startTime: saved.startTime });
          await saveEntryPositions(tx, input.dayId, entries);
        }
      }
    }
    if (!preserveAttendance) {
      await tx.itemTraveler.deleteMany({ where: { itemId: saved.id } });
      if (travelerIds.length) await tx.itemTraveler.createMany({ data: travelerIds.map((travelerId) => ({ itemId: saved.id, travelerId })) });
    }
    await tx.itineraryItemLink.deleteMany({ where: { itemId: saved.id } });
    if (links.length) await tx.itineraryItemLink.createMany({ data: links.map((link, position) => ({ itemId: saved.id, ...link, position })) });
    const removed = attachments === undefined ? [] : await syncTripAttachments(tx, tripId, AttachmentOwnerType.STOP, saved.id, attachments);
    return { id: saved.id, removed };
    });
    savedId = result.id;
    removedFiles = result.removed;
  } catch (error) {
    if (error instanceof AttachmentValidationError) return { ok: false, fieldErrors: { attachments: error.message } };
    throw error;
  }
  if (!tx) {
    refresh(tripId);
    await removeStoredTripFiles(tripId, removedFiles);
  }
  return { ok: true, id: savedId };
}

async function deleteItemInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, itemId: string): Promise<ActionResult> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const db = tx ?? getPrismaClient();
  const item = await db.itineraryItem.findFirst({ where: { id: itemId, tripId }, include: { day: { select: { id: true, attendances: { select: { travelerId: true } } } }, participants: { select: { travelerId: true } } } });
  if (!item) return { ok: false, error: "This stop is no longer available." };
  const attachments = await db.tripAttachment.findMany({ where: { tripId, ownerType: AttachmentOwnerType.STOP, ownerId: itemId }, select: { fileName: true } });
  const travelerIds = item.attendanceMode === AttendanceMode.FOLLOW_DAY
    ? item.day.attendances.map((entry) => entry.travelerId)
    : item.participants.map((entry) => entry.travelerId);
  await withTransaction(tx, async (tx) => {
    await detachMoneyContext(tx, { source: { itemId }, retainedDayId: item.dayId, travelerIds });
    await tx.tripAttachment.deleteMany({ where: { tripId, ownerType: AttachmentOwnerType.STOP, ownerId: itemId } });
    await tx.itineraryItem.delete({ where: { id: itemId } });
  });
  if (!tx) {
    refresh(tripId);
    await removeStoredTripFiles(tripId, attachments.map(({ fileName }) => fileName));
  }
  return { ok: true };
}

async function deleteDayInTrip(tripId: string, dayId: string): Promise<ActionResult> {
  const access = await writableTrip(tripId);
  if ("error" in access) return { ok: false, error: access.error };
  const removed = await getPrismaClient().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Trip" WHERE "id" = ${tripId} FOR UPDATE`;
    const day = await tx.tripDay.findFirst({
      where: { id: dayId, tripId },
      include: {
        attendances: { select: { travelerId: true } },
        items: { select: { id: true, imageUrl: true, attendanceMode: true, participants: { select: { travelerId: true } } } },
      },
    });
    if (!day) return null;
    const itemIds = day.items.map(({ id }) => id);
    const attachmentOwner = { tripId, ownerType: AttachmentOwnerType.STOP, ownerId: { in: itemIds } };
    const attachments = await tx.tripAttachment.findMany({ where: attachmentOwner, select: { fileName: true } });
    const dayTravelerIds = day.attendances.map(({ travelerId }) => travelerId);
    for (const item of day.items) {
      const travelerIds = item.attendanceMode === AttendanceMode.FOLLOW_DAY
        ? dayTravelerIds
        : item.participants.map(({ travelerId }) => travelerId);
      await detachMoneyContext(tx, { source: { itemId: item.id }, retainedDayId: null, travelerIds });
    }
    await detachMoneyContext(tx, {
      source: { dayId, itemId: null, bookingId: null },
      retainedDayId: null,
      travelerIds: dayTravelerIds,
    });
    await tx.tripAttachment.deleteMany({ where: attachmentOwner });
    await tx.tripDay.delete({ where: { id: dayId } });
    await updateTripBounds(tx, tripId);
    await tx.$executeRaw`UPDATE "TripDay" AS day SET "position" = ordered.position FROM (SELECT id, (ROW_NUMBER() OVER (ORDER BY "date") - 1)::integer AS position FROM "TripDay" WHERE "tripId" = ${tripId}) AS ordered WHERE day.id = ordered.id AND day."position" <> ordered.position`;
    return { attachments, imageUrls: day.items.flatMap(({ imageUrl }) => imageUrl ? [imageUrl] : []) };
  });
  if (!removed) return { ok: false, error: "This day is no longer available." };
  refresh(tripId);
  await removeStoredTripFiles(tripId, removed.attachments.map(({ fileName }) => fileName));
  const prefix = `/api/trips/${encodeURIComponent(tripId)}/images/`;
  await Promise.allSettled([...new Set(removed.imageUrls)].map(async (imageUrl) => {
    // Only delete objects created by this trip's upload route and no longer in use.
    if (!imageUrl.startsWith(prefix) || !isValidImageUrl(imageUrl, tripId)) return;
    const db = getPrismaClient();
    const [cover, stop, booking] = await Promise.all([
      db.trip.findFirst({ where: { id: tripId, coverImageUrl: { contains: imageUrl } }, select: { id: true } }),
      db.itineraryItem.findFirst({ where: { tripId, imageUrl: { contains: imageUrl } }, select: { id: true } }),
      db.booking.findFirst({ where: { tripId, imageUrl: { contains: imageUrl } }, select: { id: true } }),
    ]);
    if (!cover && !stop && !booking) await deleteTripImageObject(tripId, imageUrl.slice(prefix.length));
  }));
  return { ok: true };
}

type TimelineEntry = { ref: string; kind: "item" | "booking"; id: string; position: number; startTime: string | null };

async function dayEntries(tx: Prisma.TransactionClient, dayId: string): Promise<TimelineEntry[]> {
  const [items, bookings] = await Promise.all([
    tx.itineraryItem.findMany({ where: { dayId }, select: { id: true, position: true, startTime: true } }),
    tx.bookingDay.findMany({ where: { dayId }, select: {
      bookingId: true, position: true, day: { select: { date: true } },
      booking: { select: { startDate: true, endDate: true, startTime: true, endTime: true } },
    } }),
  ]);
  return [
    ...items.map((item: { id: string; position: number; startTime: string | null }) => ({ ref: `item:${item.id}`, kind: "item" as const, id: item.id, position: item.position, startTime: item.startTime })),
    ...bookings.map(({ bookingId, booking, day, position }) => {
      const date = day.date.getTime();
      const startTime = date === booking.startDate.getTime() ? booking.startTime ?? (date === booking.endDate.getTime() ? booking.endTime : null)
        : date === booking.endDate.getTime() ? booking.endTime : null;
      return { ref: `booking:${bookingId}`, kind: "booking" as const, id: bookingId, position, startTime };
    }),
  ].sort((a, b) => a.position - b.position);
}

async function saveEntryPositions(tx: Prisma.TransactionClient, dayId: string, entries: TimelineEntry[]) {
  const itemPositions = entries.flatMap((entry, position) => entry.kind === "item"
    ? [PrismaRuntime.sql`(${entry.id}::text, ${position}::integer)`]
    : []);
  if (itemPositions.length) {
    await tx.$executeRaw(PrismaRuntime.sql`
      UPDATE "ItineraryItem" AS item
      SET "position" = positions."position", "updatedAt" = CURRENT_TIMESTAMP
      FROM (VALUES ${PrismaRuntime.join(itemPositions)}) AS positions("id", "position")
      WHERE item."id" = positions."id" AND item."position" <> positions."position"
    `);
  }

  const bookingPositions = entries.flatMap((entry, position) => entry.kind === "booking"
    ? [PrismaRuntime.sql`(${entry.id}::text, ${dayId}::text, ${position}::integer)`]
    : []);
  if (bookingPositions.length) {
    await tx.$executeRaw(PrismaRuntime.sql`
      UPDATE "BookingDay" AS booking_day
      SET "position" = positions."position"
      FROM (VALUES ${PrismaRuntime.join(bookingPositions)}) AS positions("bookingId", "dayId", "position")
      WHERE booking_day."bookingId" = positions."bookingId"
        AND booking_day."dayId" = positions."dayId"
        AND booking_day."position" <> positions."position"
    `);
  }
}

async function insertBookingDay(tx: Prisma.TransactionClient, bookingId: string, dayId: string, startTime: string | null, desiredPosition?: number) {
  const entries = await dayEntries(tx, dayId);
  const position = desiredPosition === undefined ? entries.length : Math.max(0, Math.min(desiredPosition, entries.length));
  const entry: TimelineEntry = { ref: `booking:${bookingId}`, kind: "booking", id: bookingId, position, startTime };
  entries.splice(position, 0, entry);
  await tx.bookingDay.create({ data: { bookingId, dayId, position } });
  await saveEntryPositions(tx, dayId, entries);
}

export async function moveItemToDay(tripId: string, itemId: string, destinationDayId: string): Promise<ActionResult> {
  const access = await writableTrip(tripId);
  if ("error" in access) return { ok: false, error: access.error };
  const db = getPrismaClient();
  const [item, day] = await Promise.all([
    db.itineraryItem.findFirst({ where: { id: itemId, tripId }, select: { id: true, dayId: true, startTime: true, endTime: true, endDayOffset: true, startTimeZone: true, endTimeZone: true } }),
    db.tripDay.findFirst({ where: { id: destinationDayId, tripId }, select: { date: true } }),
  ]);
  if (!item || !day) return { ok: false, error: "Choose a stop and destination day on this trip." };
  if (item.dayId === destinationDayId) return { ok: true };
  const timingErrors = validateStopTiming(dateKey(day.date), item);
  if (timingErrors) return { ok: false, error: Object.values(timingErrors).join(" ") };
  await db.$transaction(async (tx) => {
    const [sourceEntries, destinationEntries] = await Promise.all([dayEntries(tx, item.dayId), dayEntries(tx, destinationDayId)]);
    const moved = sourceEntries.find((entry) => entry.ref === `item:${itemId}`);
    await tx.itineraryItem.update({ where: { id: itemId }, data: { dayId: destinationDayId, position: destinationEntries.length } });
    await tx.moneyEntry.updateMany({ where: { itemId }, data: { dayId: null } });
    await saveEntryPositions(tx, item.dayId, sourceEntries.filter((entry) => entry.ref !== `item:${itemId}`));
    await saveEntryPositions(tx, destinationDayId, [...destinationEntries, { ref: `item:${itemId}`, kind: "item", id: itemId, position: destinationEntries.length, startTime: moved?.startTime ?? null }]);
  });
  refresh(tripId);
  return { ok: true };
}

export async function reorderDayEntry(tripId: string, dayId: string, entryRef: string, targetIndex: number): Promise<ActionResult> {
  const access = await writableTrip(tripId);
  if ("error" in access) return { ok: false, error: access.error };
  const day = await getPrismaClient().tripDay.findFirst({ where: { id: dayId, tripId }, select: { id: true } });
  if (!day) return { ok: false, error: "This day is not part of the trip." };
  if (!Number.isInteger(targetIndex)) return { ok: false, error: "Choose a valid timeline position." };
  const movedEntry = await getPrismaClient().$transaction(async (tx) => {
    const entries = await dayEntries(tx, dayId);
    const currentIndex = entries.findIndex((entry) => entry.ref === entryRef);
    if (currentIndex < 0) return false;
    const [moved] = entries.splice(currentIndex, 1);
    entries.splice(Math.max(0, Math.min(targetIndex, entries.length)), 0, moved);
    await saveEntryPositions(tx, dayId, entries);
    return true;
  });
  if (!movedEntry) return { ok: false, error: "This card has already moved. Refresh the trip and try again." };
  refresh(tripId);
  return { ok: true };
}

export async function sortDayByTime(tripId: string, dayId: string): Promise<ActionResult> {
  const access = await writableTrip(tripId);
  if ("error" in access) return { ok: false, error: access.error };
  const db = getPrismaClient();
  const day = await db.tripDay.findFirst({ where: { id: dayId, tripId }, select: { id: true } });
  if (!day) return { ok: false, error: "This day is not part of the trip." };
  await db.$transaction(async (tx) => {
    const entries = await dayEntries(tx, dayId);
    entries.sort((a, b) => (a.startTime ?? "99:99").localeCompare(b.startTime ?? "99:99") || a.position - b.position);
    await saveEntryPositions(tx, dayId, entries);
  });
  refresh(tripId);
  return { ok: true };
}

async function saveBookingInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, input: {
  id?: string; kind: string; icon?: string; title: string; vendor?: string; location?: string; googleMapsUrl?: string; startDate: string; endDate: string;
  returnLocation?: string; returnGoogleMapsUrl?: string;
  startTime?: string; endTime?: string; billableDays?: string; notes?: string; imageUrl?: string; attachments?: string;
  travelerIds?: string[]; links?: string; confirmExtend?: boolean;
}): Promise<ActionResult & { id?: string }> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const title = cleanText(input.title, 140);
  if (!title) return { ok: false, fieldErrors: { title: "Add a booking name." } };
  const googleMapsUrlInput = cleanText(input.googleMapsUrl, 1000);
  const googleMapsUrl = googleMapsUrlInput ? normalizeGoogleMapsUrl(googleMapsUrlInput) : null;
  if (googleMapsUrlInput && !googleMapsUrl) return { ok: false, fieldErrors: { googleMapsUrl: "Enter a valid Google Maps link." } };
  const start = dateFromKey(input.startDate);
  const end = dateFromKey(input.endDate);
  if (!start || !end || end < start) return { ok: false, fieldErrors: { endDate: "Return or checkout must be on or after the start date." } };
  if (!getDateKeys(start, end)) return { ok: false, fieldErrors: { endDate: "A booking can span up to 366 days." } };
  const startTime = validTime(input.startTime);
  const endTime = validTime(input.endTime);
  if (startTime === false) return { ok: false, fieldErrors: { startTime: "Use a time like 09:30." } };
  if (endTime === false) return { ok: false, fieldErrors: { endTime: "Use a time like 10:45." } };
  if (dateKey(start) === dateKey(end) && startTime && endTime && endTime < startTime) return { ok: false, fieldErrors: { endTime: "Return or checkout time must follow the start time." } };
  const imageUrl = cleanText(input.imageUrl, 1000);
  const attachments = parseAttachments(input.attachments);
  if (imageUrl && !isValidImageUrl(imageUrl, tripId)) return { ok: false, fieldErrors: { imageUrl: "Enter a full image URL or upload an image." } };
  if (attachments === null) return { ok: false, fieldErrors: { attachments: "Check the attached files and try again." } };
  const kind = input.kind === BookingKind.RENTAL ? BookingKind.RENTAL : input.kind === BookingKind.PASS ? BookingKind.PASS : BookingKind.STAY;
  const returnMapsInput = kind === BookingKind.RENTAL ? cleanText(input.returnGoogleMapsUrl, 1000) : "";
  const returnGoogleMapsUrl = returnMapsInput ? normalizeGoogleMapsUrl(returnMapsInput) : null;
  if (returnMapsInput && !returnGoogleMapsUrl) return { ok: false, fieldErrors: { returnGoogleMapsUrl: "Enter a valid Google Maps link." } };
  const billableDays = kind === BookingKind.RENTAL && input.billableDays ? Number(input.billableDays) : null;
  if (billableDays !== null && (!Number.isInteger(billableDays) || billableDays < 1 || billableDays > 366)) return { ok: false, fieldErrors: { billableDays: "Enter agreed days from 1 to 366." } };
  const links = parseLinks(input.links);
  if (!links) return { ok: false, fieldErrors: { links: "Enter an http(s) URL or a same-site path starting with /." } };
  if (links.filter(({ label, url }) => isPhotoResourceUrl(label, url)).length > MAX_PHOTO_URLS) {
    return { ok: false, fieldErrors: { links: "Use up to 8 image URLs." } };
  }
  const travelerIds = await validTravelerIds(tripId, cleanIds(input.travelerIds), tx);
  const db = tx ?? getPrismaClient();
  const existing = input.id ? await db.booking.findFirst({ where: { id: input.id, tripId }, select: { id: true, icon: true, startDate: true, endDate: true } }) : null;
  if (input.id && !existing) return { ok: false, error: "This booking is no longer available." };
  const icon = input.icon === undefined
    ? existing?.icon ?? defaultBookingIcon(kind)
    : isBookingIcon(input.icon) ? input.icon : null;
  if (!icon) return { ok: false, fieldErrors: { icon: "Choose a booking icon." } };
  const datesChanged = !existing || dateKey(existing.startDate) !== dateKey(start) || dateKey(existing.endDate) !== dateKey(end);
  let removedFiles: string[] = [];
  let savedId = "";
  try {
    const result = await withTransaction(tx, async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Trip" WHERE "id" = ${tripId} FOR UPDATE`;
    if (existing) {
      const rooms = await tx.bookingRoom.findMany({ where: { bookingId: existing.id }, select: { startDate: true, endDate: true } });
      if (rooms.length && (kind !== BookingKind.STAY || rooms.some((room) =>
        (room.startDate ?? start) < start || (room.endDate ?? end) > end || (room.endDate ?? end) <= (room.startDate ?? start)))) {
        throw new TripRangeError("Adjust the room dates before changing this stay.");
      }
    }
    if (datesChanged) await createMissingDays(tx, tripId, start, end, input.confirmExtend === true);
    const data = {
      kind, icon: icon as BookingIconEnum, title, vendor: cleanText(input.vendor, 120) || null, location: cleanText(input.location, 160) || null, googleMapsUrl, imageUrl: imageUrl || null,
      returnLocation: kind !== BookingKind.RENTAL ? null : input.returnLocation === undefined ? undefined : cleanText(input.returnLocation, 160) || null,
      returnGoogleMapsUrl: kind !== BookingKind.RENTAL ? null : input.returnGoogleMapsUrl === undefined ? undefined : returnGoogleMapsUrl,
      startDate: start, endDate: end, startTime: startTime || null, endTime: endTime || null,
      billableDays, notes: cleanText(input.notes, 3000) || null,
    };
    const saved = existing
      ? await tx.booking.update({ where: { id: existing.id }, data })
      : await tx.booking.create({ data: { ...data, tripId } });
    await tx.moneyEntry.updateMany({ where: { bookingId: saved.id }, data: { dayId: null } });
    if (input.travelerIds !== undefined) {
      await tx.bookingTraveler.deleteMany({ where: { bookingId: saved.id } });
      if (travelerIds.length) await tx.bookingTraveler.createMany({ data: travelerIds.map((travelerId) => ({ bookingId: saved.id, travelerId })) });
    }
    await tx.bookingLink.deleteMany({ where: { bookingId: saved.id } });
    if (links.length) await tx.bookingLink.createMany({ data: links.map((link, position) => ({ bookingId: saved.id, ...link, position })) });
    const days = await tx.tripDay.findMany({ where: { tripId, date: { gte: start, lte: end } }, orderBy: { date: "asc" }, select: { id: true, date: true } });
    const previousPositions = existing
      ? await tx.bookingDay.findMany({ where: { bookingId: saved.id }, include: { day: { select: { date: true } } } })
      : [];
    const positionsByDate = new Map<string, number>(previousPositions.map((entry) => [dateKey(entry.day.date), entry.position] as const));
    await tx.bookingDay.deleteMany({ where: { bookingId: saved.id } });
    for (const day of days) await insertBookingDay(tx, saved.id, day.id, saved.startTime, positionsByDate.get(dateKey(day.date)));
    const removed = attachments === undefined ? [] : await syncTripAttachments(tx, tripId, AttachmentOwnerType.BOOKING, saved.id, attachments);
    return { id: saved.id, removed };
    });
    savedId = result.id;
    removedFiles = result.removed;
  } catch (error) {
    if (error instanceof TripDatesConfirmation) return { ok: false, confirmationRequired: true, missingDates: error.missingDates };
    if (error instanceof TripRangeError) return { ok: false, fieldErrors: { endDate: error.message } };
    if (error instanceof AttachmentValidationError) return { ok: false, fieldErrors: { attachments: error.message } };
    throw error;
  }
  if (!tx) {
    refresh(tripId);
    await removeStoredTripFiles(tripId, removedFiles);
  }
  return { ok: true, id: savedId };
}
export async function moveBooking(tripId: string, bookingId: string, newStartKey: string, confirmExtend = false): Promise<ActionResult> {
  const access = await writableTrip(tripId);
  if ("error" in access) return { ok: false, error: access.error };
  const newStart = dateFromKey(newStartKey);
  if (!newStart) return { ok: false, fieldErrors: { startDate: "Choose a valid start date." } };
  try {
    const moved = await getPrismaClient().$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Trip" WHERE "id" = ${tripId} FOR UPDATE`;
      const booking = await tx.booking.findFirst({ where: { id: bookingId, tripId }, select: { startDate: true, endDate: true, startTime: true } });
      if (!booking) return false;
      const offset = dayOffset(booking.startDate, newStart);
      if (offset === 0) return true;
      const newEnd = shiftDate(booking.endDate, offset);
      await createMissingDays(tx, tripId, newStart, newEnd, confirmExtend);
      await tx.booking.update({ where: { id: bookingId }, data: { startDate: newStart, endDate: newEnd } });
      const rooms = await tx.bookingRoom.findMany({ where: { bookingId } });
      for (const room of rooms) {
        if (!room.startDate && !room.endDate) continue;
        await tx.bookingRoom.update({ where: { id: room.id }, data: {
          startDate: room.startDate ? shiftDate(room.startDate, offset) : null,
          endDate: room.endDate ? shiftDate(room.endDate, offset) : null,
        } });
      }
      await tx.moneyEntry.updateMany({ where: { bookingId }, data: { dayId: null } });
      const days = await tx.tripDay.findMany({ where: { tripId, date: { gte: newStart, lte: newEnd } }, orderBy: { date: "asc" }, select: { id: true, date: true } });
      const previousPositions = await tx.bookingDay.findMany({ where: { bookingId }, include: { day: { select: { date: true } } } });
      const positionsByDate = new Map<string, number>(previousPositions.map((entry) => [dateKey(entry.day.date), entry.position] as const));
      await tx.bookingDay.deleteMany({ where: { bookingId } });
      for (const day of days) {
        const oldDate = dateKey(shiftDate(day.date, -offset));
        const position = positionsByDate.get(oldDate);
        await insertBookingDay(tx, bookingId, day.id, booking.startTime, position);
      }
      return true;
    });
    if (!moved) return { ok: false, error: "This booking is no longer available." };
  } catch (error) {
    if (error instanceof TripDatesConfirmation) return { ok: false, confirmationRequired: true, missingDates: error.missingDates };
    if (error instanceof TripRangeError) return { ok: false, error: error.message };
    throw error;
  }
  refresh(tripId);
  return { ok: true };
}

async function setBookingStatusInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, bookingId: string, status: string): Promise<ActionResult> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const allowedStatus = status === BookingStatus.CANCELLED ? BookingStatus.CANCELLED : BookingStatus.ACTIVE;
  const result = await (tx ?? getPrismaClient()).booking.updateMany({ where: { id: bookingId, tripId }, data: { status: allowedStatus } });
  if (!result.count) return { ok: false, error: "This booking is no longer available." };
  if (!tx) refresh(tripId);
  return { ok: true };
}

function splitCents(total: number, count: number) {
  if (!count) return [];
  const base = Math.floor(total / count);
  const remainder = total % count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
}

export async function saveStayRoom(tripId: string, bookingId: string, input: {
  id?: string; title: string; startDate: string; endDate: string; travelerIds: string[];
  price: string; priceBasis: string; currency: string; existingCostId?: string;
}): Promise<ActionResult> {
  const access = await writableTrip(tripId);
  if ("error" in access) return { ok: false, error: access.error };
  const title = cleanText(input.title, 140);
  const checkIn = input.startDate ? dateFromKey(input.startDate) : null;
  const checkOut = input.endDate ? dateFromKey(input.endDate) : null;
  const price = parseMoney(input.price);
  const currency = input.price ? parseCurrency(input.currency) : null;
  if (!title) return { ok: false, fieldErrors: { title: "name" } };
  if ((input.startDate && !checkIn) || (input.endDate && !checkOut)) return { ok: false, fieldErrors: { dates: "dates" } };
  if (!price.valid || (input.price && (!price.cents || !currency))) return { ok: false, fieldErrors: { price: "price" } };
  const result = await getPrismaClient().$transaction(async (tx): Promise<ActionResult> => {
    await tx.$queryRaw`SELECT "id" FROM "Trip" WHERE "id" = ${tripId} FOR UPDATE`;
    const stay = await tx.booking.findFirst({ where: { id: bookingId, tripId, kind: "STAY", status: "ACTIVE" } });
    if (!stay) return { ok: false };
    const existing = input.id ? await tx.bookingRoom.findFirst({ where: { id: input.id, bookingId } }) : null;
    if (input.id && !existing) return { ok: false };
    const start = checkIn ?? stay.startDate;
    const end = checkOut ?? stay.endDate;
    const nights = dayOffset(start, end);
    if (start < stay.startDate || end > stay.endDate || nights < 1) return { ok: false, fieldErrors: { dates: "dates" } };
    const requested = cleanIds(input.travelerIds);
    const travelerIds = (await validTravelerIds(tripId, requested, tx)).sort();
    if (!travelerIds.length || travelerIds.length !== requested.length) return { ok: false, fieldErrors: { guests: "guests" } };
    if (existing?.costId && price.cents) return { ok: false, fieldErrors: { price: "price" } };

    let costId = existing?.costId ?? null;
    if (input.existingCostId) {
      if (costId || price.cents) return { ok: false, fieldErrors: { existingCost: "cost" } };
      const savedCost = await tx.moneyEntry.findFirst({
        where: { id: input.existingCostId, tripId, bookingId, room: null },
        select: { id: true },
      });
      if (!savedCost) return { ok: false, fieldErrors: { existingCost: "cost" } };
      costId = savedCost.id;
    }
    if (price.cents && currency) {
      const amount = price.cents * (input.priceBasis === "nightly" ? nights : 1);
      if (amount > 99_999_999_999) return { ok: false, fieldErrors: { price: "price" } };
      const shares = splitCents(amount, travelerIds.length);
      const cost = await tx.moneyEntry.create({ data: {
        tripId, bookingId, title: stayRoomCostTitle(stay.title, title),
        category: MoneyCategory.LODGING, amount: amount / 100, currency,
        shares: { create: travelerIds.map((travelerId, index) => ({ travelerId, amount: shares[index] / 100 })) },
      } });
      costId = cost.id;
    }
    const data = { title, startDate: checkIn, endDate: checkOut, costId };
    if (existing) {
      await tx.bookingRoom.update({ where: { id: existing.id }, data: {
        ...data,
        occupants: { deleteMany: {}, create: travelerIds.map((travelerId) => ({ travelerId })) },
      } });
    } else {
      await tx.bookingRoom.create({ data: {
        ...data, bookingId, occupants: { create: travelerIds.map((travelerId) => ({ travelerId })) },
      } });
    }
    return { ok: true };
  });
  if (result.ok) refresh(tripId);
  return result;
}

export async function removeStayRoom(tripId: string, bookingId: string, roomId: string): Promise<ActionResult> {
  const access = await writableTrip(tripId);
  if ("error" in access) return { ok: false, error: access.error };
  const result = await getPrismaClient().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Trip" WHERE "id" = ${tripId} FOR UPDATE`;
    return tx.bookingRoom.deleteMany({ where: { id: roomId, bookingId, booking: { tripId, kind: "STAY", status: "ACTIVE" } } });
  });
  if (result.count) refresh(tripId);
  return { ok: Boolean(result.count) };
}

async function detachMoneyContext(tx: Prisma.TransactionClient, input: {
  source: { itemId: string } | { bookingId: string } | { dayId: string; itemId: null; bookingId: null };
  retainedDayId: string | null;
  travelerIds: string[];
}) {
  const entries = await tx.moneyEntry.findMany({
    where: input.source,
    select: { id: true, amount: true, scope: true, followsContext: true },
  });
  for (const entry of entries) {
    if (entry.followsContext && entry.scope === CostScope.SHARED) {
      const amountCents = parseMoney(entry.amount.toString()).cents ?? 0;
      const orderedIds = [...input.travelerIds].sort();
      const cents = splitCents(amountCents, orderedIds.length);
      await tx.moneyEntryShare.deleteMany({ where: { entryId: entry.id } });
      if (cents.length) await tx.moneyEntryShare.createMany({ data: cents.map((amount, index) => ({ entryId: entry.id, travelerId: orderedIds[index], amount: amount / 100 })) });
    }
    await tx.moneyEntry.update({ where: { id: entry.id }, data: { itemId: null, bookingId: null, dayId: input.retainedDayId, followsContext: false } });
  }
}

async function saveMoneyEntryInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, input: {
  id?: string; dayId?: string; bookingId?: string; itemId?: string; title: string; category: string; amount: string; unitPrice?: string; currency?: string;
  scope?: string; stage?: string; status?: string; splitMode?: string; payerId?: string; travelerIds?: string[];
  shares?: Record<string, string>; payments?: string; followsContext?: boolean; attachments?: string;
}): Promise<ActionResult & { id?: string }> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const title = cleanText(input.title, 140);
  if (!title) return { ok: false, fieldErrors: { title: "Add a cost name." } };
  const attachments = parseAttachments(input.attachments);
  if (attachments === null) return { ok: false, fieldErrors: { attachments: "Check the attached files and try again." } };
  const requestedCurrency = typeof input.currency === "string" ? input.currency.trim() : "";
  const unit = parseMoney(input.unitPrice);
  const hasUnit = Boolean(input.unitPrice);
  const unitTravelers = cleanIds(input.travelerIds);
  if (hasUnit && (!unit.cents || !unitTravelers.length || input.followsContext || input.scope !== "SHARED")) {
    return { ok: false, fieldErrors: { unitPrice: "Enter a positive price and select travelers for a fixed price per person." } };
  }
  const total = hasUnit ? parseMoney(((unit.cents! * unitTravelers.length) / 100).toFixed(2)) : parseMoney(input.amount);
  if (!total.valid || total.cents === null || total.cents <= 0) return { ok: false, fieldErrors: { amount: "Enter an amount greater than zero." } };
  const db = tx ?? getPrismaClient();
  const dayId = cleanText(input.dayId, 100) || null;
  const bookingId = cleanText(input.bookingId, 100) || null;
  const itemId = cleanText(input.itemId, 100) || null;
  if (Number(Boolean(dayId)) + Number(Boolean(bookingId)) + Number(Boolean(itemId)) > 1) return { ok: false, fieldErrors: { context: "Choose one trip, day, stop, or booking connection." } };
  let contextTravelerIds: string[] = [];
  if (dayId) {
    const day = await db.tripDay.findFirst({ where: { id: dayId, tripId }, select: { attendances: { select: { travelerId: true } } } });
    if (!day) return { ok: false, fieldErrors: { context: "Choose a day on this trip." } };
    contextTravelerIds = day.attendances.map((entry) => entry.travelerId);
  } else if (bookingId) {
    const booking = await db.booking.findFirst({ where: { id: bookingId, tripId }, select: { participants: { select: { travelerId: true } } } });
    if (!booking) return { ok: false, fieldErrors: { context: "Choose a booking on this trip." } };
    contextTravelerIds = booking.participants.map((entry) => entry.travelerId);
  } else if (itemId) {
    const item = await db.itineraryItem.findFirst({ where: { id: itemId, tripId }, include: { participants: { select: { travelerId: true } }, day: { select: { attendances: { select: { travelerId: true } } } } } });
    if (!item) return { ok: false, fieldErrors: { context: "Choose a stop on this trip." } };
    contextTravelerIds = item.attendanceMode === AttendanceMode.FOLLOW_DAY
      ? item.day.attendances.map((entry) => entry.travelerId)
      : item.participants.map((entry) => entry.travelerId);
  }
  let rawPayments: unknown;
  try {
    rawPayments = JSON.parse(input.payments ?? "[]");
    if (!Array.isArray(rawPayments) || rawPayments.length > 50) throw new Error();
  } catch {
    return { ok: false, fieldErrors: { payments: "Add up to 50 payment records." } };
  }
  const paymentPayerIdsInput = rawPayments.flatMap((payment) => payment && typeof payment === "object" && !Array.isArray(payment) && typeof (payment as Record<string, unknown>).payerId === "string" ? [(payment as Record<string, unknown>).payerId as string] : []).filter(Boolean);
  const payerCandidate = cleanText(input.payerId, 100);
  const requestedTravelerIds = cleanIds(input.travelerIds);
  const peopleToValidate = [...new Set([...paymentPayerIdsInput, ...(payerCandidate ? [payerCandidate] : []), ...requestedTravelerIds])];
  const validPeople = await validTravelerIds(tripId, peopleToValidate, db);
  if (validPeople.length !== peopleToValidate.length) return { ok: false, fieldErrors: { shares: "Choose travelers from this trip." } };
  const validPeopleSet = new Set(validPeople);
  const parsedPayments = parseMoneyPayments(rawPayments, validPeopleSet);
  if ("error" in parsedPayments) return { ok: false, fieldErrors: { payments: parsedPayments.error } };

  const scope = Object.values(CostScope).includes(input.scope as CostScope) ? input.scope as CostScope : CostScope.SHARED;
  const stage = Object.values(CostStage).includes(input.stage as CostStage) ? input.stage as CostStage : CostStage.ACTUAL;
  const category = Object.values(MoneyCategory).includes(input.category as MoneyCategory) ? input.category as MoneyCategory : MoneyCategory.OTHER;
  const fallbackStatus = Object.values(PaymentStatus).includes(input.status as PaymentStatus) ? input.status as PaymentStatus : PaymentStatus.UNPAID;
  const requestedSplitMode = hasUnit ? CostSplitMode.CUSTOM : Object.values(CostSplitMode).includes(input.splitMode as CostSplitMode) ? input.splitMode as CostSplitMode : CostSplitMode.EQUAL;
  const followsContext = scope === CostScope.SHARED && requestedSplitMode === CostSplitMode.EQUAL && Boolean(input.followsContext) && Boolean(dayId || bookingId || itemId);
  const splitMode = scope === CostScope.SHARED ? requestedSplitMode : CostSplitMode.UNASSIGNED;
  const travelerIds = followsContext ? contextTravelerIds : requestedTravelerIds.filter((id) => validPeopleSet.has(id));
  let sharesInCents: Array<{ travelerId: string; cents: number }> = [];
  if (scope === CostScope.PERSONAL) {
    if (travelerIds.length !== 1) return { ok: false, fieldErrors: { shares: "Choose one traveler for a personal cost." } };
    sharesInCents = [{ travelerId: travelerIds[0], cents: total.cents }];
  } else if (scope === CostScope.SHARED && !followsContext) {
    if (splitMode === CostSplitMode.EQUAL) {
      if (!travelerIds.length) return { ok: false, fieldErrors: { shares: "Choose travelers or select Trip total only." } };
      sharesInCents = splitCents(total.cents, travelerIds.length).map((cents, index) => ({ travelerId: travelerIds[index], cents }));
    } else if (splitMode === CostSplitMode.CUSTOM) {
      if (!travelerIds.length) return { ok: false, fieldErrors: { shares: "Choose travelers or select Trip total only." } };
      let assigned = 0;
      for (const travelerId of travelerIds) {
        const parsed = hasUnit ? unit : parseMoney(input.shares?.[travelerId] ?? "0");
        if (!parsed.valid || parsed.cents === null) return { ok: false, fieldErrors: { shares: "Enter valid shares with up to two decimals." } };
        assigned += parsed.cents;
        sharesInCents.push({ travelerId, cents: parsed.cents });
      }
      if (!Number.isSafeInteger(assigned) || assigned > total.cents) return { ok: false, fieldErrors: { shares: "Traveler shares cannot exceed the cost total." } };
    } else if (travelerIds.length) {
      return { ok: false, fieldErrors: { shares: "Choose a split method to include travelers." } };
    }
  }
  if (scope === CostScope.REFERENCE) sharesInCents = [];
  const status = statusFromPayments(total.cents, fallbackStatus, parsedPayments.payments);
  const payerId = payerFromPayments(payerCandidate && validPeopleSet.has(payerCandidate) ? payerCandidate : null, parsedPayments.payments);
  const existing = input.id ? await db.moneyEntry.findFirst({ where: { id: input.id, tripId }, select: {
    id: true, currency: true, followsContext: true, room: { select: { bookingId: true } },
  } }) : null;
  if (input.id && !existing) return { ok: false, error: "This cost is no longer available." };
  if (existing?.room && (bookingId !== existing.room.bookingId || (followsContext && !existing.followsContext))) {
    return { ok: false, fieldErrors: { context: "Keep room costs linked to their stay and choose their shares directly." } };
  }
  const currency = requestedCurrency === existing?.currency ? existing.currency : parseCurrency(requestedCurrency);
  if (requestedCurrency && !currency) return { ok: false, fieldErrors: { currency: "Choose a currency like THB or JPY." } };
  let removedFiles: string[] = [];
  let savedId = "";
  try {
    const result = await withTransaction(tx, async (tx) => {
    const data = {
      dayId, bookingId, itemId, title, category, amount: total.cents! / 100,
      currency: currency ?? existing?.currency ?? (await tx.trip.findUniqueOrThrow({ where: { id: tripId }, select: { currency: true } })).currency,
      scope, stage, splitMode, paymentStatus: status, payerId, followsContext,
      unitPrice: hasUnit ? unit.cents! / 100 : null,
    };
    const saved = existing
      ? await tx.moneyEntry.update({ where: { id: existing.id }, data })
      : await tx.moneyEntry.create({ data: { ...data, tripId } });
    await tx.moneyEntryShare.deleteMany({ where: { entryId: saved.id } });
    if (sharesInCents.length) await tx.moneyEntryShare.createMany({ data: sharesInCents.map((share) => ({ entryId: saved.id, travelerId: share.travelerId, amount: share.cents / 100 })) });
    await tx.moneyEntryPayment.deleteMany({ where: { entryId: saved.id } });
    if (parsedPayments.payments.length) await tx.moneyEntryPayment.createMany({ data: parsedPayments.payments.map((payment) => ({
      entryId: saved.id, payerId: payment.payerId, amount: payment.amountCents / 100, paidAt: payment.paidAt, note: payment.note,
    })) });
    const removed = attachments === undefined ? [] : await syncTripAttachments(tx, tripId, AttachmentOwnerType.COST, saved.id, attachments);
    return { id: saved.id, removed };
    });
    savedId = result.id;
    removedFiles = result.removed;
  } catch (error) {
    if (error instanceof AttachmentValidationError) return { ok: false, fieldErrors: { attachments: error.message } };
    throw error;
  }
  if (!tx) {
    refresh(tripId);
    await removeStoredTripFiles(tripId, removedFiles);
  }
  return { ok: true, id: savedId };
}

async function deleteMoneyEntryInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, entryId: string): Promise<ActionResult> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const db = tx ?? getPrismaClient();
  const attachments = await db.tripAttachment.findMany({ where: { tripId, ownerType: AttachmentOwnerType.COST, ownerId: entryId }, select: { fileName: true } });
  const result = await withTransaction(tx, async (innerTx) => {
    await innerTx.tripAttachment.deleteMany({ where: { tripId, ownerType: AttachmentOwnerType.COST, ownerId: entryId } });
    return innerTx.moneyEntry.deleteMany({ where: { id: entryId, tripId } });
  });
  if (!result.count) return { ok: false, error: "This cost is no longer available." };
  if (!tx) {
    refresh(tripId);
    await removeStoredTripFiles(tripId, attachments.map(({ fileName }) => fileName));
  }
  return { ok: true };
}
async function deleteBookingInTrip(tx: Prisma.TransactionClient | undefined, tripId: string, bookingId: string): Promise<ActionResult> {
  if (!tx) {
    const access = await writableTrip(tripId);
    if ("error" in access) return { ok: false, error: access.error };
  }
  const db = tx ?? getPrismaClient();
  const booking = await db.booking.findFirst({ where: { id: bookingId, tripId }, include: { participants: { select: { travelerId: true } } } });
  if (!booking) return { ok: false, error: "This booking is no longer available." };
  const attachments = await db.tripAttachment.findMany({ where: { tripId, ownerType: AttachmentOwnerType.BOOKING, ownerId: bookingId }, select: { fileName: true } });
  const startDay = await db.tripDay.findUnique({ where: { tripId_date: { tripId, date: booking.startDate } }, select: { id: true } });
  await withTransaction(tx, async (tx) => {
    await detachMoneyContext(tx, { source: { bookingId }, retainedDayId: startDay?.id ?? null, travelerIds: booking.participants.map((entry) => entry.travelerId) });
    await tx.tripAttachment.deleteMany({ where: { tripId, ownerType: AttachmentOwnerType.BOOKING, ownerId: bookingId } });
    await tx.booking.delete({ where: { id: bookingId } });
  });
  if (!tx) {
    refresh(tripId);
    await removeStoredTripFiles(tripId, attachments.map(({ fileName }) => fileName));
  }
  return { ok: true };
}

export async function updateTrip(...args: ActionArgs<typeof updateTripInTrip>) {
  return updateTripInTrip(undefined, ...args);
}

export async function deleteTrip(tripId: string): Promise<ActionResult> {
  const access = await writableTrip(tripId);
  if ("error" in access) return { ok: false, error: access.error };
  if (access.trip.ownerId !== access.user.id) return { ok: false, error: "Only the trip owner can delete this trip." };

  const db = getPrismaClient();
  const removed = await db.$transaction(async (tx) => {
    const trip = await tx.trip.findFirst({
      where: { id: tripId, ownerId: access.user.id },
      select: {
        coverImageUrl: true,
        attachments: { select: { fileName: true } },
        items: { select: { imageUrl: true } },
        bookings: { select: { imageUrl: true } },
      },
    });
    if (!trip) return null;

    await tx.trip.delete({ where: { id: tripId } });
    const imagePrefix = `/api/trips/${encodeURIComponent(tripId)}/images/`;
    const imageNames = [trip.coverImageUrl, ...trip.items.map(({ imageUrl }) => imageUrl), ...trip.bookings.map(({ imageUrl }) => imageUrl)]
      .flatMap((imageUrl) => imageUrl?.startsWith(imagePrefix) ? [imageUrl.slice(imagePrefix.length)] : [])
      .filter((imageName) => /^[0-9a-f-]{36}\.(?:avif|gif|jpg|png|webp)$/.test(imageName));
    return {
      fileNames: trip.attachments.map(({ fileName }) => fileName),
      imageNames,
    };
  });

  if (!removed) return { ok: false, error: "This trip is not available to your account." };

  await Promise.allSettled([
    ...removed.fileNames.map((fileName) => deleteTripFileObject(tripId, fileName)),
    ...removed.imageNames.map((imageName) => deleteTripImageObject(tripId, imageName)),
  ]);
  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return { ok: true };
}

export async function addTripDates(...args: ActionArgs<typeof addTripDatesInTrip>) {
  return addTripDatesInTrip(undefined, ...args);
}

export async function updateDay(...args: ActionArgs<typeof updateDayInTrip>) {
  return updateDayInTrip(undefined, ...args);
}

export async function saveAttendance(...args: ActionArgs<typeof saveAttendanceInTrip>) {
  return saveAttendanceInTrip(undefined, ...args);
}

export async function saveTraveler(...args: ActionArgs<typeof saveTravelerInTrip>) {
  return saveTravelerInTrip(undefined, ...args);
}

export async function saveItem(...args: ActionArgs<typeof saveItemInTrip>) {
  return saveItemInTrip(undefined, ...args);
}

export async function saveBooking(...args: ActionArgs<typeof saveBookingInTrip>) {
  return saveBookingInTrip(undefined, ...args);
}

export async function setBookingStatus(...args: ActionArgs<typeof setBookingStatusInTrip>) {
  return setBookingStatusInTrip(undefined, ...args);
}

export async function saveMoneyEntry(...args: ActionArgs<typeof saveMoneyEntryInTrip>) {
  return saveMoneyEntryInTrip(undefined, ...args);
}

export async function deleteMoneyEntry(...args: ActionArgs<typeof deleteMoneyEntryInTrip>) {
  return deleteMoneyEntryInTrip(undefined, ...args);
}

export async function deleteBooking(...args: ActionArgs<typeof deleteBookingInTrip>) {
  return deleteBookingInTrip(undefined, ...args);
}

export async function deleteItem(...args: ActionArgs<typeof deleteItemInTrip>) {
  return deleteItemInTrip(undefined, ...args);
}

export async function deleteDay(tripId: string, dayId: string) {
  return deleteDayInTrip(tripId, dayId);
}

type ActionArgs<T> = T extends (tx: Prisma.TransactionClient | undefined, ...args: infer Args) => unknown ? Args : never;

class PlanError extends Error {}

function planObject(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new PlanError(`${path} must be an object.`);
  return value as Record<string, unknown>;
}

function planRows(value: unknown, path: string, max = 366) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > max) throw new PlanError(`${path} must be a list of up to ${max} entries.`);
  return value;
}

function planText(row: Record<string, unknown>, key: string, fallback = "") {
  const value = row[key];
  if (value == null) return fallback;
  if (typeof value !== "string") throw new PlanError(`${key} must be text.`);
  return value;
}

function planOptionalNumber(row: Record<string, unknown>, key: string) {
  const value = row[key];
  if (value == null) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) throw new PlanError(`${key} must be a number.`);
  return value;
}

function planEnum<T extends string>(row: Record<string, unknown>, key: string, values: Record<string, T>, fallback: T) {
  const value = planText(row, key, fallback);
  if (!Object.values(values).includes(value as T)) throw new PlanError(`Invalid ${key}: ${value}.`);
  return value as T;
}

function planAmount(row: Record<string, unknown>, key: string) {
  const value = row[key];
  if (value == null) return "";
  if (typeof value !== "number" && typeof value !== "string") throw new PlanError(`${key} must be an amount.`);
  return String(value);
}

function planRef(value: unknown, ids: Map<string, string>, label: string) {
  if (typeof value !== "string" || !ids.has(value)) throw new PlanError(`Unknown ${label}: ${String(value)}.`);
  return ids.get(value)!;
}

function planRefs(value: unknown, ids: Map<string, string>, label: string) {
  return planRows(value, label).map((ref) => planRef(ref, ids, label));
}

function travelerReferenceKey(value: string) {
  return value.trim().normalize("NFC").toLowerCase();
}

function tripPlanTravelers(ids: Map<string, string>, roster: { id: string; name: string; email: string | null }[]) {
  const byNameOrEmail = new Map<string, Set<string>>();
  for (const { id, name, email } of roster) {
    for (const value of [name, email]) {
      if (!value) continue;
      const key = travelerReferenceKey(value);
      const matches = byNameOrEmail.get(key) ?? new Set<string>();
      matches.add(id);
      byNameOrEmail.set(key, matches);
    }
  }
  function resolve(value: unknown, field: string) {
    if (typeof value !== "string" || !value.trim()) throw new PlanError(`${field} must use a traveler ID, name, or email.`);
    const id = ids.get(value.trim());
    if (id) return id;
    const matches = byNameOrEmail.get(travelerReferenceKey(value));
    if (!matches?.size) throw new PlanError(`Unknown traveler in ${field}: ${value}. Add them to travelers or use a saved traveler ID.`);
    if (matches.size > 1) throw new PlanError(`Ambiguous traveler in ${field}: ${value}. Use a traveler ID.`);
    return [...matches][0];
  }
  function list(value: unknown) {
    if (value === "all") return roster.map(({ id }) => id);
    return [...new Set(planRows(value, "travelers", 1000).map((ref) => resolve(ref, "travelers")))];
  }
  return { resolve, list };
}

function planId(row: Record<string, unknown>, ids: Map<string, string>, importingNewTrip: boolean) {
  const id = planText(row, "id");
  if (!id || importingNewTrip) return undefined;
  if (/^new:[\w-]{1,60}$/.test(id) && !ids.has(id)) return undefined;
  return planRef(id, ids, "record ID");
}

function rememberId(row: Record<string, unknown>, ids: Map<string, string>, savedId?: string) {
  const key = planText(row, "id");
  if (key && savedId) ids.set(key, savedId);
}

function requireSaved<T extends ActionResult>(result: T): T {
  if (result.confirmationRequired) throw new PlanError(`This booking adds days (${result.missingDates?.join(", ")}). Set extendTrip to true to apply it.`);
  if (!result.ok) throw new PlanError(result.error ?? (Object.values(result.fieldErrors ?? {}).join(" ") || "Could not save."));
  return result;
}

const planFields: Record<string, string[]> = {
  trip: ["title", "location", "currency", "coverImageUrl", "attachments"],
  travelers: ["id", "name", "email"],
  days: ["date", "title", "route", "travelers", "order"],
  bookings: ["id", "kind", "icon", "status", "title", "vendor", "location", "googleMapsUrl", "returnLocation", "returnGoogleMapsUrl", "imageUrl", "startDate", "endDate", "startTime", "endTime", "billableDays", "notes", "travelers", "links", "attachments", "extendTrip", "rooms"],
  rooms: ["id", "title", "startDate", "endDate", "travelers", "cost"],
  stops: ["id", "date", "title", "category", "icon", "startTime", "endTime", "endDate", "startTimeZone", "endTimeZone", "location", "googleMapsUrl", "origin", "destination", "originGoogleMapsUrl", "destinationGoogleMapsUrl", "transportMode", "transportModeOther", "driveDurationMinutes", "driveDistanceKm", "driveBufferMinutes", "notes", "imageUrl", "travelers", "links", "attachments", "transportBooking"],
  costs: ["id", "title", "amount", "perTraveler", "currency", "category", "stage", "scope", "splitMode", "followsAttendance", "travelers", "shares", "date", "stop", "booking", "paymentStatus", "payer", "payments", "attachments"],
  remove: ["costs", "stops", "bookings"],
};

function checkPlanFields(row: Record<string, unknown>, label: string) {
  const unknown = Object.keys(row).find((key) => !planFields[label].includes(key));
  if (unknown) throw new PlanError(`Unknown ${label} field: ${unknown}.`);
}

async function eachPlanRow(value: unknown, label: string, run: (row: Record<string, unknown>, path: string) => Promise<void>, parent = "") {
  const field = `${parent}${label}`;
  const rows = planRows(value, field, label === "days" ? MAX_DAYS : 1000);
  const seen = new Set<string>();
  for (const [index, value] of rows.entries()) {
    const path = `${field}[${index + 1}]`;
    try {
      const row = label === "travelers" && typeof value === "string" ? { name: value } : planObject(value, path);
      checkPlanFields(row, label);
      const key = planText(row, label === "days" ? "date" : "id");
      if (key && seen.has(key)) throw new PlanError(`Duplicate entry: ${key}.`);
      if (key) seen.add(key);
      await run(row, path);
    } catch (error) {
      if (error instanceof PlanError) throw new PlanError(`${path}: ${error.message}`);
      throw error;
    }
  }
}

function planLinks(row: Record<string, unknown>) {
  return planRows(row.links, "links", 12).map((value) => {
    const link = planObject(value, "Link");
    const label = planText(link, "label");
    const url = planText(link, "url");
    if (!url || /[\r\n]/.test(url) || /[|\r\n]/.test(label)) throw new PlanError("Enter a valid link label and URL.");
    return `${label} | ${url}`;
  }).join("\n");
}

function planAttachments(row: Record<string, unknown>) {
  if (!("attachments" in row)) return undefined;
  const attachments = planRows(row.attachments, "attachments", 30).map((value) => {
    const attachment = planObject(value, "Attachment");
    const allowed = ["fileName", "name", "contentType", "sizeBytes", "position"];
    const unknown = Object.keys(attachment).find((key) => !allowed.includes(key));
    if (unknown) throw new PlanError(`Unknown attachment field: ${unknown}.`);
    const sizeBytes = attachment.sizeBytes;
    if (typeof sizeBytes !== "number" || !Number.isSafeInteger(sizeBytes)) throw new PlanError("Attachment sizeBytes must be a whole number.");
    return {
      fileName: planText(attachment, "fileName"),
      name: planText(attachment, "name"),
      contentType: planText(attachment, "contentType"),
      sizeBytes,
      position: typeof attachment.position === "number" ? attachment.position : 0,
    };
  });
  return JSON.stringify(attachments);
}

function planHasAttachments(value: unknown) {
  return Array.isArray(value) && value.some((row) => row && typeof row === "object" && !Array.isArray(row)
    && Array.isArray((row as Record<string, unknown>).attachments) && ((row as Record<string, unknown>).attachments as unknown[]).length > 0);
}

export async function applyTripJson(existingTripId: string | null, source: string): Promise<ActionResult & { tripId?: string }> {
  const user = await getCurrentAccount();
  if (!user) return { ok: false, error: "Sign in with an account that can edit trips." };
  if (typeof source !== "string" || source.length > MAX_TRIP_PLAN_CHARS) return { ok: false, error: "Use JSON under 450,000 characters." };
  let decoded: unknown;
  try {
    decoded = readTripPlan(source);
  } catch {
    return { ok: false, error: "Check the JSON syntax and try again." };
  }

  try {
    const plan = planObject(decoded, "Plan");
    const rosterFields = ["travelers", "people", "users"].filter((field) => Object.hasOwn(plan, field));
    const keys = ["version", "trip", ...rosterFields, "days", "bookings", "stops", "costs", "remove"];
    if (plan.version !== 1) throw new PlanError("Use version 1 and the fields shown in the exported plan.");
    if (rosterFields.length > 1) throw new PlanError("Use one traveler list for the trip. Combine people and users into travelers.");
    const unknown = Object.keys(plan).find((key) => !keys.includes(key));
    if (unknown) throw new PlanError(`Unknown plan field: ${unknown}.`);
    if (existingTripId === null && (
      planHasAttachments(plan.trip ? [plan.trip] : []) || planHasAttachments(plan.bookings) || planHasAttachments(plan.stops) || planHasAttachments(plan.costs)
    )) throw new PlanError("Uploaded files are stored separately from JSON. Create the trip first, then upload its files.");

    const tripId = await getPrismaClient().$transaction(async (tx) => {
      let tripId = existingTripId;
      if (tripId !== null) {
        const trip = await tx.trip.findFirst({
          where: { id: tripId, OR: [{ ownerId: user.id }, { shares: { some: { userId: user.id, role: "COLLABORATOR" } } }] },
          select: { id: true },
        });
        if (!trip) throw new PlanError("This trip is not available to your account.");
      } else {
        const details = planObject(plan.trip, "trip");
        const title = cleanText(planText(details, "title"), 100);
        if (!title) throw new PlanError("Add a trip name.");
        const trip = await tx.trip.create({ data: { title, ownerId: user.id }, select: { id: true } });
        tripId = trip.id;
      }
      const targetTripId = tripId;
      const identityMap = (rows: { id: string }[]) => new Map(rows.map(({ id }) => [id, id]));
      const originalTravelers = await tx.traveler.findMany({
        where: { tripId: targetTripId }, select: { id: true, name: true, email: true },
        orderBy: [{ position: "asc" }, { id: "asc" }],
      });
      const people = identityMap(originalTravelers);
      const bookings = identityMap(await tx.booking.findMany({ where: { tripId: targetTripId }, select: { id: true } }));
      const stops = identityMap(await tx.itineraryItem.findMany({ where: { tripId: targetTripId }, select: { id: true } }));
      const costs = identityMap(await tx.moneyEntry.findMany({ where: { tripId: targetTripId }, select: { id: true } }));

      if (plan.trip !== undefined) {
        const row = planObject(plan.trip, "trip");
        checkPlanFields(row, "trip");
        requireSaved(await updateTripInTrip(tx, targetTripId, {
          title: planText(row, "title"), location: planText(row, "location"), coverImageUrl: planText(row, "coverImageUrl"),
          currency: "currency" in row ? planText(row, "currency") : undefined,
          attachments: planAttachments(row),
        }));
      }

      await eachPlanRow(plan[rosterFields[0]], "travelers", async (row) => {
        const id = planId(row, people, existingTripId === null);
        const original = originalTravelers.find((traveler) => traveler.id === id);
        const name = "name" in row ? cleanText(planText(row, "name"), 80) : original?.name ?? "";
        const email = "email" in row ? cleanText(planText(row, "email"), 254).toLowerCase() : original?.email ?? "";
        if (!name || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new PlanError("Enter a traveler name and a valid email if provided.");
        if (id) {
          await tx.traveler.update({ where: { id }, data: { name, email: email || null } });
        } else {
          rememberId(row, people, requireSaved(await saveTravelerInTrip(tx, targetTripId, name, email, [])).id);
        }
      });
      const travelers = tripPlanTravelers(people, await tx.traveler.findMany({
        where: { tripId: targetTripId }, select: { id: true, name: true, email: true },
        orderBy: [{ position: "asc" }, { id: "asc" }],
      }));

      const dayIndex = async () => new Map((await tx.tripDay.findMany({
        where: { tripId: targetTripId }, select: { id: true, date: true },
      })).map((day) => [dateKey(day.date), day.id]));
      let days = await dayIndex();
      await eachPlanRow(plan.days, "days", async (row) => {
        const date = planText(row, "date");
        if (!dateFromKey(date)) throw new PlanError("Use a date like 2026-11-28.");
        if (!days.has(date)) {
          requireSaved(await addTripDatesInTrip(tx, targetTripId, date));
          days = await dayIndex();
        }
        const dayId = days.get(date)!;
        if ("title" in row || "route" in row) {
          const original = await tx.tripDay.findUniqueOrThrow({ where: { id: dayId } });
          requireSaved(await updateDayInTrip(tx, targetTripId, dayId, {
            title: "title" in row ? planText(row, "title") : original.title ?? undefined,
            route: "route" in row ? planText(row, "route") : original.route ?? undefined,
          }));
        }
        if ("travelers" in row) {
          requireSaved(await saveAttendanceInTrip(tx, targetTripId, dayId, travelers.list(row.travelers)));
        }
      });

      const roomPlans: { bookingId: string; rows: unknown; path: string }[] = [];
      await eachPlanRow(plan.bookings, "bookings", async (row, path) => {
        const id = planId(row, bookings, existingTripId === null);
        const kind = planEnum(row, "kind", BookingKind, "STAY");
        const result = requireSaved(await saveBookingInTrip(tx, targetTripId, {
          id, kind,
          icon: row.icon === undefined ? undefined : planEnum(row, "icon", BookingIconEnum, defaultBookingIcon(kind)),
          title: planText(row, "title"),
          vendor: planText(row, "vendor"), location: planText(row, "location"), googleMapsUrl: planText(row, "googleMapsUrl"), notes: planText(row, "notes"),
          returnLocation: "returnLocation" in row ? planText(row, "returnLocation") : undefined,
          returnGoogleMapsUrl: "returnGoogleMapsUrl" in row ? planText(row, "returnGoogleMapsUrl") : undefined,
          startDate: planText(row, "startDate"), endDate: planText(row, "endDate"),
          startTime: planText(row, "startTime"), endTime: planText(row, "endTime"),
          billableDays: planAmount(row, "billableDays"), imageUrl: planText(row, "imageUrl"),
          travelerIds: id && row.travelers === undefined ? undefined : travelers.list(row.travelers), links: planLinks(row),
          attachments: planAttachments(row),
          confirmExtend: row.extendTrip === true,
        }));
        rememberId(row, bookings, result.id);
        if (result.id && row.status !== undefined) requireSaved(await setBookingStatusInTrip(tx, targetTripId, result.id, planEnum(row, "status", BookingStatus, "ACTIVE")));
        if (result.id && row.rooms !== undefined) roomPlans.push({ bookingId: result.id, rows: row.rooms, path });
      });

      days = await dayIndex();
      await eachPlanRow(plan.stops, "stops", async (row) => {
        const id = planId(row, stops, existingTripId === null);
        const result = requireSaved(await saveItemInTrip(tx, targetTripId, {
          id, dayId: planRef(row.date, days, "trip date"),
          title: planText(row, "title"), category: planEnum(row, "category", ItemCategory, "ACTIVITY"),
          icon: row.icon === undefined ? undefined : row.icon == null || row.icon === "DEFAULT" ? "DEFAULT" : planEnum(row, "icon", BookingIconEnum, "MAP_PIN"),
          startTime: planText(row, "startTime"), endTime: planText(row, "endTime"),
          endDate: "endDate" in row ? planText(row, "endDate") : undefined,
          startTimeZone: "startTimeZone" in row ? planText(row, "startTimeZone") : undefined,
          endTimeZone: "endTimeZone" in row ? planText(row, "endTimeZone") : undefined,
          origin: planText(row, "origin"), destination: planText(row, "destination"),
          originGoogleMapsUrl: planText(row, "originGoogleMapsUrl"), destinationGoogleMapsUrl: planText(row, "destinationGoogleMapsUrl"),
          transportMode: row.transportMode == null ? undefined : planEnum(row, "transportMode", TransportMode, TransportMode.OTHER),
          transportModeOther: planText(row, "transportModeOther"),
          driveDurationMinutes: planOptionalNumber(row, "driveDurationMinutes"),
          driveDistanceKm: planOptionalNumber(row, "driveDistanceKm"),
          driveBufferMinutes: planOptionalNumber(row, "driveBufferMinutes"),
          location: planText(row, "location"), googleMapsUrl: planText(row, "googleMapsUrl"), notes: planText(row, "notes"), imageUrl: planText(row, "imageUrl"),
          attendanceMode: id && row.travelers === undefined ? undefined : row.travelers == null ? "FOLLOW_DAY" : "SELECTED",
          travelerIds: row.travelers == null ? undefined : travelers.list(row.travelers),
          links: planLinks(row),
          attachments: planAttachments(row),
          transportBookingId: row.transportBooking == null ? undefined : planRef(row.transportBooking, bookings, "transport booking"),
        }));
        rememberId(row, stops, result.id);
      });

      await eachPlanRow(plan.costs, "costs", async (row) => {
        const id = planId(row, costs, existingTripId === null);
        let amount = planAmount(row, "amount");
        const unitPrice = planAmount(row, "perTraveler");
        if (amount && unitPrice) throw new PlanError("Use amount or perTraveler for this cost.");
        const scope = planEnum(row, "scope", CostScope, "SHARED");
        const shareAmounts = new Map<string, string>();
        for (const [key, value] of Object.entries(row.shares == null ? {} : planObject(row.shares, "shares"))) {
          const travelerId = travelers.resolve(key, "shares");
          if (shareAmounts.has(travelerId)) throw new PlanError(`A traveler has more than one share: ${key}.`);
          shareAmounts.set(travelerId, planAmount({ amount: value }, "amount"));
        }
        const shares = Object.fromEntries(shareAmounts);
        if (!amount && !unitPrice && Object.keys(shares).length) {
          let cents = 0;
          for (const share of Object.values(shares)) {
            const parsed = parseMoney(share);
            if (!parsed.valid || parsed.cents === null) throw new PlanError("Enter a valid amount for each share.");
            cents += parsed.cents;
          }
          amount = (cents / 100).toFixed(2);
        }
        if (!id && !amount && !unitPrice) {
          if (planRows(row.payments, "payments", 50).length) throw new PlanError("Add a cost amount before recording payments.");
          return;
        }
        const travelerIds = row.travelers === undefined ? [...shareAmounts.keys()] : travelers.list(row.travelers);
        if (Object.keys(shares).some((id) => !travelerIds.includes(id))) throw new PlanError("Each share must belong to a selected traveler.");
        if (unitPrice && Object.keys(shares).length) throw new PlanError("Use perTraveler or custom shares for this cost.");
        if (unitPrice && scope !== "SHARED") throw new PlanError("Use perTraveler for a shared cost with selected travelers.");
        const payments = planRows(row.payments, "payments", 50).map((value) => {
          const payment = planObject(value, "Payment");
          return {
            amount: planAmount(payment, "amount"), paidAt: planText(payment, "paidAt"), note: planText(payment, "note"),
            payerId: payment.payer == null ? "" : travelers.resolve(payment.payer, "payments.payer"),
          };
        });
        const result = requireSaved(await saveMoneyEntryInTrip(tx, targetTripId, {
          id, title: planText(row, "title"), amount, unitPrice,
          currency: planText(row, "currency"), category: planEnum(row, "category", MoneyCategory, "OTHER"),
          stage: planEnum(row, "stage", CostStage, "ACTUAL"), scope,
          splitMode: planEnum(row, "splitMode", CostSplitMode, row.followsAttendance === true ? "EQUAL" : shareAmounts.size ? "CUSTOM" : travelerIds.length ? "EQUAL" : "UNASSIGNED"),
          followsContext: row.followsAttendance === true, travelerIds, shares,
          dayId: row.date == null ? undefined : planRef(row.date, days, "trip date"),
          itemId: row.stop == null ? undefined : planRef(row.stop, stops, "stop"),
          bookingId: row.booking == null ? undefined : planRef(row.booking, bookings, "booking"),
          status: planEnum(row, "paymentStatus", PaymentStatus, "UNPAID"),
          payerId: row.payer == null ? undefined : travelers.resolve(row.payer, "payer"),
          payments: JSON.stringify(payments),
          attachments: planAttachments(row),
        }));
        rememberId(row, costs, result.id);
      });

      for (const { bookingId, rows, path } of roomPlans) {
        const stay = await tx.booking.findUniqueOrThrow({
          where: { id: bookingId }, select: { kind: true, startDate: true, endDate: true, rooms: true },
        });
        const roomIds = identityMap(stay.rooms);
        await eachPlanRow(rows, "rooms", async (row) => {
          if (stay.kind !== BookingKind.STAY) throw new PlanError("Rooms must belong to a stay.");
          const id = planId(row, roomIds, existingTripId === null);
          const existing = stay.rooms.find((room) => room.id === id);
          const title = cleanText(planText(row, "title", existing?.title), 140);
          if (!title) throw new PlanError("Add a room name.");
          const startKey = planText(row, "startDate");
          const endKey = planText(row, "endDate");
          const startDate = row.startDate === undefined ? existing?.startDate ?? null : dateFromKey(startKey);
          const endDate = row.endDate === undefined ? existing?.endDate ?? null : dateFromKey(endKey);
          const start = startDate ?? stay.startDate;
          const end = endDate ?? stay.endDate;
          if ((startKey && !startDate) || (endKey && !endDate) || start < stay.startDate || end > stay.endDate || end <= start) {
            throw new PlanError("Room dates must be within the stay and checkout must follow check-in.");
          }
          const guestIds = existing && row.travelers === undefined ? undefined : travelers.list(row.travelers);
          if (guestIds && !guestIds.length) throw new PlanError("Choose at least one room guest in travelers.");
          const costId = row.cost === undefined ? existing?.costId ?? null : row.cost === null ? null : planRef(row.cost, costs, "room cost");
          if (costId && !await tx.moneyEntry.findFirst({
            where: { id: costId, tripId: targetTripId, bookingId, ...(existing ? { OR: [{ room: null }, { room: { id: existing.id } }] } : { room: null }) },
            select: { id: true },
          })) throw new PlanError("Choose a cost linked to this stay and available for this room.");
          const guests = guestIds?.map((travelerId) => ({ travelerId }));
          const data = { title, startDate, endDate, costId };
          if (existing) {
            await tx.bookingRoom.update({ where: { id: existing.id }, data: {
              ...data, occupants: guests && { deleteMany: {}, create: guests },
            } });
          } else {
            await tx.bookingRoom.create({ data: { ...data, bookingId, occupants: { create: guests } } });
          }
        }, `${path}.`);
      }

      if (plan.remove !== undefined) {
        const remove = planObject(plan.remove, "remove");
        checkPlanFields(remove, "remove");
        for (const id of planRefs(remove.costs, costs, "cost")) requireSaved(await deleteMoneyEntryInTrip(tx, targetTripId, id));
        for (const id of planRefs(remove.stops, stops, "stop")) requireSaved(await deleteItemInTrip(tx, targetTripId, id));
        for (const id of planRefs(remove.bookings, bookings, "booking")) requireSaved(await deleteBookingInTrip(tx, targetTripId, id));
      }

      await eachPlanRow(plan.days, "days", async (row) => {
        if (row.order === undefined) return;
        const dayId = planRef(row.date, days, "trip date");
        const entries = await dayEntries(tx, dayId);
        const ordered: TimelineEntry[] = [];
        for (const value of planRows(row.order, "order", 732)) {
          if (typeof value !== "string") throw new PlanError("Use stop:<id> or booking:<id> in order.");
          const separator = value.indexOf(":");
          if (separator < 0) throw new PlanError("Use stop:<id> or booking:<id> in order.");
          const kind = value.slice(0, separator);
          if (kind !== "stop" && kind !== "booking") throw new PlanError("Use stop:<id> or booking:<id> in order.");
          const id = planRef(value.slice(separator + 1), kind === "stop" ? stops : bookings, kind);
          const entry = entries.find((entry) => entry.id === id && entry.kind === (kind === "stop" ? "item" : "booking"));
          if (!entry || ordered.includes(entry)) throw new PlanError(`Order entry ${value} is missing from this day or repeated.`);
          ordered.push(entry);
        }
        await saveEntryPositions(tx, dayId, [...ordered, ...entries.filter((entry) => !ordered.includes(entry))]);
      });
      return targetTripId;
    }, { isolationLevel: "Serializable", timeout: 60_000 });

    refresh(tripId);
    return { ok: true, tripId };
  } catch (error) {
    if (error instanceof PlanError) return { ok: false, error: error.message };
    console.error("Could not apply trip JSON", error instanceof Error ? error.name : "Unknown error");
    return { ok: false, error: "The plan could not be saved. No changes were applied. Refresh the trip and try again." };
  }
}
