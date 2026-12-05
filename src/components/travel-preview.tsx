import { getMessages } from "@/lib/messages";
import Image from "next/image";
import { MapPin, Route } from "lucide-react";
import type { Locale } from "@/lib/locale";
import { getRandomTravelDestination, type TravelDestination } from "@/lib/travel-destinations";

export const travelPreviewTimes = ["09:00", "12:30", "16:00"] as const;

export function TravelPreview({ locale, showRoute = false, destination: suppliedDestination }: { locale: Locale; showRoute?: boolean; destination?: TravelDestination }) {
  const { example } = getMessages(locale).copy.travelPreview;
  const destination = suppliedDestination ?? getRandomTravelDestination();

  return (
    <div className={showRoute ? "travel-preview travel-preview-home" : "travel-preview travel-preview-auth"} aria-hidden={showRoute ? undefined : true}>
      <Image
        src={destination.image}
        alt=""
        fill
        sizes={showRoute ? "(max-width: 760px) 100vw, 720px" : "(max-width: 760px) 100vw, (max-width: 1200px) 55vw, 600px"}
        loading={showRoute ? "eager" : "lazy"}
        fetchPriority={showRoute ? "high" : undefined}
      />
      {showRoute && <figure className="preview-itinerary">
        <figcaption>
          <span className="preview-route-icon"><Route size={20} aria-hidden="true" /></span>
          <span>
            <small>{example} · {destination.country[locale]}</small>
            <strong>{destination.name[locale]}</strong>
            <span className="preview-destination-description">{destination.description[locale]}</span>
          </span>
        </figcaption>
        <ol>
          {destination.stops.map((stop, index) => <li key={stop}>
            <MapPin size={13} aria-hidden="true" />
            <span>{stop}</span>
            <time>{travelPreviewTimes[index]}</time>
          </li>)}
        </ol>
      </figure>}
      {!showRoute && <div className="preview-place-label">
        <span className="preview-place-icon"><MapPin size={17} aria-hidden="true" /></span>
        <span>
          <small>{destination.country[locale]}</small>
          <strong>{destination.name[locale]}</strong>
          <span className="preview-destination-description">{destination.description[locale]}</span>
        </span>
      </div>}
    </div>
  );
}
