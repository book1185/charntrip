"use client";

import { useState } from "react";
import { TravelIllustration } from "./travel-illustration";

export function TripCover({ src, className = "" }: { src: string | null; className?: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const showImage = Boolean(src && failedSource !== src);

  return <span className={`trip-cover ${className}`}>
    {showImage
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={src!} alt="" loading="lazy" onError={() => setFailedSource(src)} />
      : <TravelIllustration variant="landscape" />}
  </span>;
}
