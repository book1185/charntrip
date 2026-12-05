import { dayOffset, parseDateKey } from "@/lib/trip-dates";

export function estimatedRentalDays(startDate: string, endDate: string, startTime?: string | null, endTime?: string | null) {
  const start = parseDateKey(startDate);
  const end = parseDateKey(endDate);
  if (!start || !end || end < start) return null;
  const days = dayOffset(start, end);
  return Math.max(1, days + (startTime && endTime && endTime > startTime ? 1 : 0));
}

type RentalLocations = {
  location: string | null;
  googleMapsUrl: string | null;
  returnLocation: string | null;
  returnGoogleMapsUrl: string | null;
};

export function rentalEndpoints(booking: RentalLocations) {
  const pickup = { location: booking.location, googleMapsUrl: booking.googleMapsUrl };
  const dropoff = booking.returnLocation || booking.returnGoogleMapsUrl
    ? { location: booking.returnLocation, googleMapsUrl: booking.returnGoogleMapsUrl }
    : pickup;
  return { pickup, dropoff };
}
