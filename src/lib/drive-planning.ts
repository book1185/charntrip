export function googleMapsDrivingDirectionsUrl(origin: string, destination: string) {
  if (!origin.trim() || !destination.trim()) return null;
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("origin", origin.trim());
  url.searchParams.set("destination", destination.trim());
  url.searchParams.set("travelmode", "driving");
  return url.toString();
}

export function formatDriveDuration(minutes: number, locale: string) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  const format = (value: number, unit: "hour" | "minute") => new Intl.NumberFormat(locale, {
    style: "unit",
    unit,
    unitDisplay: "short",
    maximumFractionDigits: 0,
  }).format(value);
  if (!hours) return format(remainingMinutes, "minute");
  return [format(hours, "hour"), remainingMinutes ? format(remainingMinutes, "minute") : ""].filter(Boolean).join(" ");
}

export function estimateDriveArrival(departureTime: string, durationMinutes: number, bufferMinutes: number) {
  const match = /^(\d{2}):(\d{2})$/.exec(departureTime);
  if (!match) return null;
  const totalMinutes = Number(match[1]) * 60 + Number(match[2]) + durationMinutes + bufferMinutes;
  const dayOffset = Math.floor(totalMinutes / 1440);
  const minutesInDay = totalMinutes % 1440;
  return {
    time: `${String(Math.floor(minutesInDay / 60)).padStart(2, "0")}:${String(minutesInDay % 60).padStart(2, "0")}`,
    dayOffset,
  };
}

export function estimateDriveDeparture(arrivalTime: string, durationMinutes: number, bufferMinutes: number) {
  const match = /^(\d{2}):(\d{2})$/.exec(arrivalTime);
  if (!match) return null;
  const arrivalMinutes = Number(match[1]) * 60 + Number(match[2]);
  const departureMinutes = arrivalMinutes - durationMinutes - bufferMinutes;
  const dayOffset = Math.floor(departureMinutes / 1440);
  const minutesInDay = ((departureMinutes % 1440) + 1440) % 1440;
  return {
    time: `${String(Math.floor(minutesInDay / 60)).padStart(2, "0")}:${String(minutesInDay % 60).padStart(2, "0")}`,
    dayOffset,
  };
}
