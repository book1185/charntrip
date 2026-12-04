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
  if (user.role === "VIEWER") redirect("/trips?error=read_only");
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

export async function shareTrip(formData: FormData) {
  const user = await getCurrentAccount();
  if (!user) redirect("/login");
  if (user.role === "VIEWER") redirect("/trips?error=read_only");
  const tripId = String(formData.get("tripId") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!tripId || !email || email.length > 254) redirect("/trips?error=share_invalid");
  const db = getPrismaClient();
  const trip = await db.trip.findFirst({ where: { id: tripId, ownerId: user.id }, select: { id: true } })
    .catch(() => redirect("/trips?error=share_failed"));
  if (!trip) redirect("/trips?error=forbidden");
  const target = await db.user.findUnique({ where: { email }, select: { id: true, role: true } })
    .catch(() => redirect("/trips?error=share_failed"));
  if (!target || target.role !== "VIEWER" || target.id === user.id) redirect("/trips?error=share_target");
  await db.tripShare.upsert({ where: { tripId_userId: { tripId, userId: target.id } }, create: { tripId, userId: target.id }, update: {} })
    .catch(() => redirect("/trips?error=share_failed"));
  revalidatePath("/trips");
}
