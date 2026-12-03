import { TravelIllustration } from "./travel-illustration";
import Image from "next/image";
import { MapPin, Route } from "lucide-react";
import type { Locale } from "@/lib/locale";

const route = {
  en: { example: "Sample itinerary", place: "A day in Kamakura", stops: ["Hasedera Temple", "Lunch in Hase", "Enoshima coast"] },
  th: { example: "ตัวอย่างกำหนดการ", place: "หนึ่งวันในคามาคุระ", stops: ["วัดฮาเซเดระ", "มื้อกลางวันที่ฮาเซะ", "ชายฝั่งเอโนชิมะ"] },
};
const times = ["09:00", "12:30", "16:00"];

export function TravelPreview({ locale, showRoute = false }: { locale: Locale; showRoute?: boolean }) {
  const { example, place, stops } = route[locale];

  return (
    <div className={showRoute ? "travel-preview travel-preview-home" : "travel-preview travel-preview-auth"} aria-hidden={showRoute ? undefined : true}>
      <Image
        src="/kamakura-coast.webp"
        alt=""
        fill
        sizes={showRoute ? "(max-width: 760px) 100vw, 720px" : "520px"}
        loading={showRoute ? "eager" : "lazy"}
        fetchPriority={showRoute ? "high" : undefined}
      />
      <TravelIllustration variant="landscape" className="travel-preview-art" />
      {showRoute && <figure className="preview-itinerary">
        <figcaption>
          <span className="preview-route-icon"><Route size={20} aria-hidden="true" /></span>
          <span><small>{example}</small><strong>{place}</strong></span>
        </figcaption>
        <ol>
          {stops.map((stop, index) => <li key={stop}>
            <MapPin size={13} aria-hidden="true" />
            <span>{stop}</span>
            <time>{times[index]}</time>
          </li>)}
        </ol>
      </figure>}
    </div>
  );
}
