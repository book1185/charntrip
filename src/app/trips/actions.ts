"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/accounts";
import { getPrismaClient } from "@/lib/prisma";
import { DEFAULT_TRIP_CURRENCY, parseCurrency } from "@/lib/currency";
import { dateRangeKeys, parseDateKey } from "@/lib/trip-dates";

export async function createTrip(formData: FormData) {
  const user = await getCurrentAccount();
  if (!user) redirect("/login");
  const title = String(formData.get("title") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const currency = parseCurrency(formData.get("currency") ?? DEFAULT_TRIP_CURRENCY);
  const coverImageUrl = String(formData.get("coverImageUrl") ?? "").trim();
  const startsOnInput = String(formData.get("startsOn") ?? "").trim();
  const endsOnInput = String(formData.get("endsOn") ?? "").trim();
  const startsOn = parseDateKey(startsOnInput);
  const endsOn = parseDateKey(endsOnInput);
  if (!title || title.length > 100 || location.length > 100 || coverImageUrl.length > 1000 || !currency) redirect("/trips?error=invalid");
  if ((startsOnInput && !startsOn) || (endsOnInput && !endsOn) || (startsOn && endsOn && startsOn > endsOn)) redirect("/trips?error=invalid");
  if (coverImageUrl) {
    try { if (!/^https?:$/.test(new URL(coverImageUrl).protocol)) throw new Error(); }
    catch { redirect("/trips?error=invalid"); }
  }
  const firstDay = startsOn ?? endsOn;
  const lastDay = endsOn ?? startsOn;
  const dates = firstDay && lastDay ? dateRangeKeys(firstDay, lastDay) : [];
  if (!dates) redirect("/trips?error=invalid");
  const trip = await getPrismaClient().trip.create({
    data: {
      title,
      location: location || null,
      currency,
      coverImageUrl: coverImageUrl || null,
      startsOn: firstDay,
      endsOn: lastDay,
      ownerId: user.id,
      days: dates.length ? {
        create: dates.map((key, position) => ({ date: parseDateKey(key)!, position })),
      } : undefined,
    },
    select: { id: true },
  }).catch(() => redirect("/trips?error=create_failed"));
  revalidatePath("/trips");
  redirect(`/trips/${trip.id}?created=1`);
}

type TripShareRole = "COLLABORATOR" | "VIEW_ONLY";
type TripShareResult = { ok: true } | { ok: false; error: "sign_in" | "forbidden" | "invalid" | "account_not_found" | "share_not_found" | "failed" };

function validTripShareRole(role: unknown): role is TripShareRole {
  return role === "COLLABORATOR" || role === "VIEW_ONLY";
}

async function canManageTripShares(tripId: string, userId: string) {
  return Boolean(await getPrismaClient().trip.findFirst({ where: { id: tripId, ownerId: userId }, select: { id: true } }));
}

function refreshTripShares(tripId: string) {
  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
}

function actionInput(input: unknown) {
  return input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {};
}

export async function shareTrip(rawInput: unknown): Promise<TripShareResult> {
  const user = await getCurrentAccount();
  if (!user) return { ok: false, error: "sign_in" };
  const input = actionInput(rawInput);
  const tripId = typeof input.tripId === "string" ? input.tripId : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!tripId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !validTripShareRole(input.role)) return { ok: false, error: "invalid" };
  if (!await canManageTripShares(tripId, user.id)) return { ok: false, error: "forbidden" };

  const db = getPrismaClient();
  let target: { id: string } | null;
  try {
    target = await db.user.findUnique({ where: { email }, select: { id: true } });
  } catch {
    return { ok: false, error: "failed" };
  }
  if (!target || target.id === user.id) return { ok: false, error: "account_not_found" };
  try {
    await db.tripShare.upsert({
      where: { tripId_userId: { tripId, userId: target.id } },
      create: { tripId, userId: target.id, role: input.role },
      update: { role: input.role },
    });
  } catch {
    return { ok: false, error: "failed" };
  }
  refreshTripShares(tripId);
  return { ok: true };
}

export async function updateTripShare(rawInput: unknown): Promise<TripShareResult> {
  const user = await getCurrentAccount();
  if (!user) return { ok: false, error: "sign_in" };
  const input = actionInput(rawInput);
  const tripId = typeof input.tripId === "string" ? input.tripId : "";
  const userId = typeof input.userId === "string" ? input.userId : "";
  if (!tripId || !userId || !validTripShareRole(input.role)) return { ok: false, error: "invalid" };
  if (!await canManageTripShares(tripId, user.id)) return { ok: false, error: "forbidden" };
  try {
    const updated = await getPrismaClient().tripShare.updateMany({
      where: { tripId, userId },
      data: { role: input.role },
    });
    if (!updated.count) return { ok: false, error: "share_not_found" };
  } catch {
    return { ok: false, error: "failed" };
  }
  refreshTripShares(tripId);
  return { ok: true };
}

export async function removeTripShare(rawInput: unknown): Promise<TripShareResult> {
  const user = await getCurrentAccount();
  if (!user) return { ok: false, error: "sign_in" };
  const input = actionInput(rawInput);
  const tripId = typeof input.tripId === "string" ? input.tripId : "";
  const userId = typeof input.userId === "string" ? input.userId : "";
  if (!tripId || !userId) return { ok: false, error: "invalid" };
  if (!await canManageTripShares(tripId, user.id)) return { ok: false, error: "forbidden" };
  try {
    const removed = await getPrismaClient().tripShare.deleteMany({ where: { tripId, userId } });
    if (!removed.count) return { ok: false, error: "share_not_found" };
  } catch {
    return { ok: false, error: "failed" };
  }
  refreshTripShares(tripId);
  return { ok: true };
}
