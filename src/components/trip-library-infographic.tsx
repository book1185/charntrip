import { Route } from "lucide-react";

export function TripLibraryInfographic({ days }: { days: number }) {
  const markers = Array.from({ length: Math.min(days, 5) }, (_, index) => index);

  return (
    <span className="trip-library-infographic" aria-hidden="true">
      {days === 0 ? <Route size={21} strokeWidth={1.6} /> : (
        <span className="trip-infographic-timeline">
          {markers.map((day) => <span className="trip-infographic-day" key={day} />)}
        </span>
      )}
    </span>
  );
}
