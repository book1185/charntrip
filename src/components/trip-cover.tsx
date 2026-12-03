"use client";

import { useState } from "react";
import { TravelIllustration } from "./travel-illustration";
import { TripLibraryInfographic } from "./trip-library-infographic";

export function TripCover({ src, className = "", fallbackLabel, itineraryDays }: { src: string | null; className?: string; fallbackLabel?: string; itineraryDays?: number }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const imageSrc = src && failedSource !== src ? src : null;

  return <span className={`trip-cover ${className}`}>
    {imageSrc
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={imageSrc} alt="" loading="lazy" onError={() => setFailedSource(imageSrc)} />
      : itineraryDays !== undefined
        ? <TripLibraryInfographic days={itineraryDays} />
      : fallbackLabel
        ? <span className="trip-cover-fallback-letter">{Array.from(fallbackLabel.trim())[0]?.toLocaleUpperCase()}</span>
        : <TravelIllustration variant="landscape" />}
  </span>;
}
