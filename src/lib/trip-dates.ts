export const MAX_TRIP_DAYS = 366;
const DAY_MS = 86_400_000;

export function parseDateKey(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && dateKey(date) === value ? date : null;
}

export function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function shiftDate(date: Date, amount: number) {
  return new Date(date.getTime() + amount * DAY_MS);
}

export function dayOffset(from: Date, to: Date) {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

export function addCalendarDays(key: string, amount: number) {
  return dateKey(shiftDate(new Date(`${key}T00:00:00.000Z`), amount));
}

export function dateRangeKeys(start: Date, end: Date) {
  const count = dayOffset(start, end) + 1;
  if (!Number.isFinite(count) || count < 1 || count > MAX_TRIP_DAYS || end.getUTCFullYear() > 9999 || start.getUTCFullYear() < 1) return null;
  return Array.from({ length: count }, (_, index) => dateKey(shiftDate(start, index)));
}

export function itineraryDateKeys(start: Date, end: Date, first?: Date, last?: Date) {
  const span = dateRangeKeys(first && first < start ? first : start, last && last > end ? last : end);
  if (!span || end < start) return null;

  const startKey = dateKey(start);
  const endKey = dateKey(end);
  const firstKey = first && dateKey(first);
  const lastKey = last && dateKey(last);
  // Bridge extensions to the existing itinerary and preserve gaps outside the requested range.
  return span.filter((key) => (key >= startKey && key <= endKey)
    || (firstKey && startKey < firstKey && key < firstKey)
    || (lastKey && endKey > lastKey && key > lastKey));
}

export function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatTripRange(start: string | null, end: string | null, locale: string) {
  const first = start ?? end;
  if (!first) return null;

  const format = (key: string, includeYear: boolean) => new Intl.DateTimeFormat(locale, {
    month: "short", day: "numeric", year: includeYear ? "numeric" : undefined, timeZone: "UTC",
  }).format(new Date(`${key}T00:00:00Z`));
  if (!start || !end || start === end) return format(first, true);
  return `${format(start, start.slice(0, 4) !== end.slice(0, 4))} – ${format(end, true)}`;
}
