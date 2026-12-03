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

export function costWithoutSharesLabel(entry: MoneyEntryRecord, locale: string) {
  const thai = locale === "th";
  if (entry.scope === "PERSONAL") return thai ? "ค่าใช้จ่ายส่วนตัว" : "Personal cost";
  if (entry.splitMode === "UNASSIGNED" && !entry.followsContext) return thai ? "รวมในยอดทริปเท่านั้น" : "Trip total only";
  return thai ? "รอแบ่งค่าใช้จ่าย" : "Split pending";
}

export function statusName(value: string) {
  switch (value) {
    case "PAID": return "Paid";
    case "PARTIAL": return "Partially paid";
    case "ESTIMATE": return "Estimate";
    case "REFERENCE": return "Reference only";
    case "NOT_TRACKED": return "Not tracked";
    default: return "Unpaid";
  }
}

