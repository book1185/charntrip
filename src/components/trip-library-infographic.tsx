import { MapPin, Route } from "lucide-react";

export function TripLibraryInfographic({ days }: { days: number }) {
  const markers = Array.from({ length: Math.min(days, 5) }, (_, index) => index);

  return (
    <span className="trip-library-infographic" aria-hidden="true">
      {days === 0 ? <Route strokeWidth={1.5} /> : days === 1 ? <MapPin strokeWidth={1.5} /> : (
        <span className="trip-infographic-timeline">
          {markers.map((day) => <span className="trip-infographic-day" key={day} />)}
        </span>
      )}
    </span>
  );
}
