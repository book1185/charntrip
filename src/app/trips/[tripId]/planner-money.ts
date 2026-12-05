import { getMessages } from "@/lib/messages";
import type { MoneyEntryRecord } from "./types";

export function toCents(value: string | null | undefined) {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

export function formatAmount(cents: number, locale: string) {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(cents / 100);
}

export function formatMoney(cents: number, currency: string, locale: string) {
  return currency + " " + formatAmount(cents, locale);
}

export function stayRoomCostTitle(stayTitle: string, roomTitle: string) {
  return `${stayTitle} · ${roomTitle}`.trim().slice(0, 140);
}

export function costWithoutSharesLabel(entry: MoneyEntryRecord, locale: string) {
  const copy = getMessages(locale).copy.plannerMoney;
  if (entry.scope === "PERSONAL") return copy.personalCost;
  if (entry.splitMode === "UNASSIGNED" && !entry.followsContext) return copy.tripTotalOnly;
  return copy.splitPending;
}

export function costDisplayStatus(entry: MoneyEntryRecord) {
  return entry.scope === "REFERENCE" ? "REFERENCE" : entry.stage === "ESTIMATE" ? "ESTIMATE" : entry.paymentStatus;
}

export function bookingCostTarget(costId: string) {
  return `planner-booking-cost-${costId}`;
}

export function statusName(value: string, locale: string) {
  const status = getMessages(locale).copy.plannerMoney.status as Record<string, string>;
  return status[value] ?? status.UNPAID;
}

