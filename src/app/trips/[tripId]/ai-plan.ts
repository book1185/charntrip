import { getMessages } from "@/lib/messages";
import { parseCurrency } from "@/lib/currency";
import { normalizeGoogleMapsUrl } from "@/lib/google-maps";
import { dayOffset, parseDateKey } from "@/lib/trip-dates";
import { exportTripPlan } from "./plan-json";
import type { TripRecord } from "./types";

export const aiCategories = ["ATTRACTION", "FOOD", "TRANSPORT", "ACTIVITY", "NOTE", "OTHER"] as const;
export type AiStop = {
  existingStopId?: string; title: string; category: string; startTime: string; endTime: string;
  location: string; notes: string; googleMapsUrl: string;
  estimate: string; currency: string;
};
export type AiPlan = { title: string; destination: string; days: { date: string; title: string; stops: AiStop[] }[] };

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${path}: expected an object.`);
  return value as Record<string, unknown>;
}
function text(row: Record<string, unknown>, key: string, max: number, required = false) {
  const value = row[key];
  if (value != null && typeof value !== "string") throw new Error(`${key}: use text.`);
  const result = (value as string | undefined)?.trim() ?? "";
  if ((required && !result) || result.length > max) throw new Error(`${key}: ${required ? "required, " : ""}maximum ${max} characters.`);
  return result;
}
function fields(row: Record<string, unknown>, allowed: string[], path: string) {
  const unknown = Object.keys(row).find((key) => !allowed.includes(key));
  if (unknown) throw new Error(`${path}: unsupported field “${unknown}”. Use the copied prompt's format.`);
}

/** AI draft contract. Saved stop references require explicit refinement during conversion. */
export function parseAiPlan(source: string): AiPlan {
  if (source.length > 450_000) throw new Error("Use a response under 450,000 characters.");
  const clean = source.trim();
  let decoded: unknown;
  try {
    decoded = JSON.parse(clean);
  } catch {
    const blocks = [...clean.matchAll(/```(?:json)?[ \t]*\r?\n([\s\S]*?)```/gi)];
    try {
      if (blocks.length !== 1) throw new Error();
      decoded = JSON.parse(blocks[0][1]);
    } catch {
      throw new Error("Paste the complete reply containing one JSON itinerary. If needed, ask the AI to format it again.");
    }
  }
  const root = object(decoded, "Plan");
  fields(root, ["title", "destination", "days"], "Plan");
  if (!Array.isArray(root.days) || !root.days.length || root.days.length > 60) throw new Error("Include between 1 and 60 days.");
  const seen = new Set<string>();
  let count = 0;
  const days = root.days.map((value, i) => {
    const row = object(value, `Day ${i + 1}`);
    fields(row, ["date", "title", "stops"], `Day ${i + 1}`);
    const date = text(row, "date", 10, true);
    if (!parseDateKey(date) || seen.has(date)) throw new Error(`Day ${i + 1}: use a valid, unique date (YYYY-MM-DD).`);
    seen.add(date);
    if (!Array.isArray(row.stops) || row.stops.length > 50) throw new Error(`${date}: include up to 50 stops.`);
    const stops = row.stops.map((value, j) => {
      const stop = object(value, `${date}, stop ${j + 1}`);
      fields(stop, ["existingStopId", "title", "category", "startTime", "endTime", "location", "notes", "googleMapsUrl", "estimate", "currency"], `Stop ${j + 1}`);
      const category = text(stop, "category", 20) || "ACTIVITY";
      if (!aiCategories.includes(category as typeof aiCategories[number])) throw new Error(`${date}, stop ${j + 1}: choose a supported category.`);
      const startTime = text(stop, "startTime", 5), endTime = text(stop, "endTime", 5);
      if ([startTime, endTime].some((time) => time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) throw new Error(`${date}: use 24-hour times (HH:MM), or leave blank.`);
      if (endTime && (!startTime || endTime < startTime)) throw new Error(`${date}: end time must follow start time on the same day. Split overnight travel into separate stops.`);
      const googleMapsUrl = text(stop, "googleMapsUrl", 1000);
      if (googleMapsUrl && !normalizeGoogleMapsUrl(googleMapsUrl)) throw new Error(`${date}: use a valid Google Maps link or leave it blank.`);
      const estimate = stop.estimate == null ? "" : String(stop.estimate).trim();
      if (estimate && (!/^\d+(\.\d{1,2})?$/.test(estimate) || Number(estimate) <= 0 || Number(estimate) > 999999999)) throw new Error(`${date}: estimates must be positive numbers with up to two decimals.`);
      const currency = text(stop, "currency", 3).toUpperCase();
      if (estimate && !parseCurrency(currency)) throw new Error(`${date}: add a valid currency code for the estimate.`);
      count++;
      return { ...(stop.existingStopId ? { existingStopId: text(stop, "existingStopId", 100) } : {}), title: text(stop, "title", 140, true), category, startTime, endTime, location: text(stop, "location", 200), notes: text(stop, "notes", 5000), googleMapsUrl, estimate, currency };
    });
    return { date, title: text(row, "title", 100), stops };
  }).sort((a, b) => a.date.localeCompare(b.date));
  if (!count || count > 300) throw new Error("Include between 1 and 300 stops.");
  if (dayOffset(parseDateKey(days[0].date)!, parseDateKey(days.at(-1)!.date)!) >= 366) throw new Error("Keep the trip within 366 consecutive days.");
  return { title: text(root, "title", 100, true), destination: text(root, "destination", 100), days };
}

export function aiPlanImport(plan: AiPlan, trip: TripRecord | null, refine = false) {
  const saved: Record<string, unknown>[] = trip && refine ? JSON.parse(exportTripPlan(trip)).stops : [];
  const used = new Set<string>();
  const stops = plan.days.flatMap((day, d) => day.stops.map((stop, s) => {
    const original = stop.existingStopId ? saved.find(row => row.id === stop.existingStopId) : undefined;
    if (stop.existingStopId && (!refine || !original || used.has(stop.existingStopId))) throw new Error("This response references an unknown or repeated saved stop. Use Refine itinerary with a fresh prompt.");
    if (original && original.date !== day.date) throw new Error("Keep saved stops on their original dates. Use Move to day in the timeline to move them.");
    if (stop.existingStopId) used.add(stop.existingStopId);
    return { ...original, id: stop.existingStopId || `new:ai-${d}-${s}`, date: day.date, title: stop.title, category: stop.category,
      startTime: stop.startTime, endTime: stop.endTime, location: stop.location, notes: stop.notes, googleMapsUrl: stop.googleMapsUrl };
  }));
  return JSON.stringify({ version: 1,
    ...(trip ? {} : { trip: { title: plan.title, location: plan.destination, currency: plan.days.flatMap(d => d.stops).find(s => s.estimate)?.currency || "USD" } }),
    days: plan.days.map(day => {
      const current = trip?.days.find(d => d.date === day.date);
      if (!current) return { date: day.date, title: day.title, travelers: "all" };
      if (!refine) return { date: day.date };
      const proposed = day.stops.filter(s => s.existingStopId).map(s => `stop:${s.existingStopId}`);
      const selected = new Set(proposed);
      const order = [...current.items.map(s => ({ ref: `stop:${s.id}`, position: s.position })), ...current.bookings.map(b => ({ ref: `booking:${b.id}`, position: b.position }))].sort((a,b) => a.position - b.position).map(({ref}) => selected.has(ref) ? proposed.shift()! : ref);
      return { date: day.date, order };
    }),
    stops,
    costs: plan.days.flatMap((day, d) => day.stops.flatMap((stop, s) => stop.estimate ? [{
      id: `new:ai-cost-${d}-${s}`, title: stop.title, stop: stop.existingStopId || `new:ai-${d}-${s}`, amount: stop.estimate,
      currency: stop.currency, stage: "ESTIMATE", paymentStatus: "UNPAID", category: stop.category === "FOOD" ? "FOOD" : stop.category === "TRANSPORT" ? "TRANSPORT" : "OTHER",
    }] : [])),
  });
}

export function buildAiPrompt(details: { destination: string; start: string; end: string; pace: string; wishes: string; locale: string }, trip: TripRecord | null, includeStops: boolean, refine = false) {
  const outputLanguage = getMessages("en").copy.aiPlanner.outputLanguageNames[details.locale === "th" ? "th" : "en"];
  const context = refine && trip ? `REFINE EXISTING ITINERARY. Return edited stops with their exact existingStopId. Keep each saved stop on its original date. Include all stops you want to reorder, in desired order. New stops omit existingStopId. Omitted saved stops are preserved. Do not include cost estimates for saved stops unless the user explicitly asks for an additional cost. Preserve existing notes unless changing them is requested. Existing stops (these names, dates, times, locations and notes will be shared when you copy): ${JSON.stringify(trip.days.filter(d => (!details.start || d.date >= details.start) && (!details.end || d.date <= details.end)).map(d => ({date:d.date, stops:d.items.map(s => ({existingStopId:s.id,title:s.title,category:s.category,startTime:s.startTime || "",endTime:s.endTime || "",location:s.location || "",notes:s.notes || "",googleMapsUrl:s.googleMapsUrl || ""}))})))}` : "";
  return `${context}\nHelp me plan an itinerary for ${details.destination.trim() || trip?.location || trip?.title || "the trip described below"}.
${details.start && details.end ? `Travel dates: ${details.start} to ${details.end}.` : "Use the dates in my request if provided. If dates are missing, ask me what day the trip starts so the itinerary can be imported."}
Preferred pace (follow my request if it differs): ${details.pace}. Write titles, locations and notes in ${outputLanguage}.
My preferences: ${details.wishes || "A balanced mix of local food, sights and free time."}
${trip && !refine ? `This adds stops to an existing trip. Do not repeat existing activities. ${includeStops ? `Existing schedule (context only): ${JSON.stringify(trip.days.map(d => ({ date: d.date, stops: d.items.map(s => ({ title: s.title, time: s.startTime, location: s.location })) })))}` : ""}` : refine ? "Improve this saved itinerary according to my preferences." : "Create a new trip with a descriptive title."}
Group nearby places, allow realistic travel and meal breaks, and leave breathing room. Include transport as stops when useful. Ask clarifying questions first if essential details are missing.
Do not invent confirmed reservations, prices, opening hours, or map pins. Note details that need checking. Estimates are OPTIONAL total costs for the whole group, not per person; include only when reasonably supported, with currency. Leave unknown times blank. Do not invent travelers or personal data.
When the plan is ready, return ONLY a JSON object, without commentary, using this exact shape:
{"title":"Trip name","destination":"City, country","days":[{"date":"${details.start || "YYYY-MM-DD"}","title":"Day theme","stops":[{"title":"Place or activity","category":"ATTRACTION","startTime":"09:00","endTime":"10:00","location":"Place, area","notes":"Useful tips and details to verify","googleMapsUrl":"","estimate":"","currency":""}]}]}
Allowed categories: ${aiCategories.join(", ")}. Dates: YYYY-MM-DD, within the requested dates. Times: 24-hour HH:MM or empty strings; same-day only. Use at most 60 days and 300 stops. estimate is an optional positive decimal total for the whole group, currency is its ISO code such as JPY or THB. Omit estimates when uncertain. googleMapsUrl must be a verified HTTPS Google Maps URL or blank. In refine mode, also include existingStopId for saved stops. Use only the fields above. Return days and stops in the intended visiting order.`;
}
