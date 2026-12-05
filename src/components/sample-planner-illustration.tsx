import { BedDouble, CalendarDays, GitBranch, MapPin, Route, Ticket, UsersRound, Wallet } from "lucide-react";
import { travelPreviewTimes } from "@/components/travel-preview";
import type { Locale, Messages } from "@/lib/locale";
import type { TravelDestination } from "@/lib/travel-destinations";

const plannerTabs = [
  { id: "itinerary", icon: Route },
  { id: "travelers", icon: UsersRound },
  { id: "bookings", icon: Ticket },
  { id: "budget", icon: Wallet },
] as const;

const sampleRoomAmounts: Record<string, [number, number, number]> = {
  JPY: [12000, 8000, 10000],
  THB: [4200, 2600, 3500],
  EUR: [150, 95, 120],
  LAK: [1400000, 900000, 1200000],
  VND: [1500000, 900000, 1200000],
  IDR: [1500000, 900000, 1200000],
  SGD: [180, 110, 145],
  MYR: [550, 320, 450],
  KRW: [170000, 100000, 140000],
  TWD: [4500, 2800, 3600],
  CNY: [900, 550, 750],
  HKD: [1300, 800, 1000],
  PHP: [5000, 3000, 4200],
  CHF: [190, 120, 160],
  TRY: [4500, 2800, 3600],
  MAD: [1400, 850, 1150],
  EGP: [5000, 3000, 4200],
  ZAR: [2200, 1300, 1800],
  USD: [160, 100, 130],
  CAD: [220, 140, 180],
  MXN: [2800, 1600, 2200],
  AUD: [230, 145, 190],
  NZD: [220, 135, 180],
  CZK: [3500, 2200, 2900],
  ISK: [20000, 12500, 16500],
};

export function SamplePlannerIllustration({ messages, locale, destination, className = "auth-route-sample" }: { messages: Messages; locale: Locale; destination: TravelDestination; className?: string }) {
  const thai = locale === "th";
  const { example, place: placeTemplate } = messages.copy.travelPreview;
  const place = placeTemplate.replace("{destination}", destination.name[locale]);
  const stops = destination.stops;
  const meetup = thai ? `จุดนัดพบใน${destination.name.th}` : `Meet in ${destination.name.en}`;
  const hotel = thai ? `โรงแรมใน${destination.name.th}` : `Hotel in ${destination.name.en}`;
  const secondStay = thai ? `ที่พักใน${destination.name.th}` : `Stay near ${destination.name.en}`;
  const roomAmounts = sampleRoomAmounts[destination.currencyCode] ?? [100, 80, 90];
  const money = new Intl.NumberFormat(thai ? "th-TH" : "en-US", {
    style: "currency",
    currency: destination.currencyCode,
    maximumFractionDigits: 0,
  });
  const dayLabel = messages.copy.plannerClient.dayIndex1.replace("{index1}", "1");
  const dayCount = messages.copy.plannerClient.dayCountOne.replace("{count}", "1");
  const travelerCount = messages.copy.plannerClient.travelerCountMany.replace("{count}", "4");

  return (
    <section className={className} aria-labelledby="sample-planner-title">
      <h2 id="sample-planner-title">{example}</h2>
      <div className="sample-planner-illustration" aria-hidden="true">
        <header className="trip-hero sample-trip-hero">
          <div className="trip-hero-content">
            <div className="trip-hero-summary">
              <h1>{place}</h1>
              <div className="trip-hero-meta">
                <span><CalendarDays />{dayCount}</span>
                <span><UsersRound />{travelerCount}</span>
              </div>
            </div>
          </div>
        </header>
        <div className="sample-planner-tabs">
          {plannerTabs.map(({ id, icon: Icon }) => (
            <span className="planner-tab" data-state={id === "itinerary" ? "active" : undefined} key={id}>
              <span className="planner-tab-icon"><Icon size={17} /></span>
              <span>{messages.copy.plannerOptions.tabs[id]}</span>
            </span>
          ))}
        </div>
        <div className="sample-planner-body">
          <div className="day-heading sample-planner-day-heading" data-single-day="true">
            <div className="day-heading-copy"><h3>{dayLabel}</h3></div>
          </div>
          <div className="timeline-list sample-planner-timeline">
            <article className="timeline-entry">
              <time className="timeline-time">{travelPreviewTimes[0]}</time>
              <span className="timeline-marker" data-category="ATTRACTION"><MapPin size={16} /></span>
              <h4 className="timeline-title">{stops[0]}</h4>
              <div className="timeline-entry-details"><span className="timeline-category">{messages.copy.plannerOptions.categories.ATTRACTION}</span></div>
            </article>
          </div>
          <div className="split-plan sample-split-plan">
            <div className="sample-feature-heading"><GitBranch size={16} />{thai ? "แผนแยกกลุ่ม" : "Split plans"}</div>
            <div className="split-plan-routes">
              <div className="split-plan-route"><strong>{thai ? "เมย์และนก" : "May and Nook"}</strong><div>12:30 · {stops[1]}</div></div>
              <div className="split-plan-route"><strong>{thai ? "เจและเฟิร์น" : "Jay and Fern"}</strong><div>12:30 · {stops[2]}</div></div>
            </div>
            <div className="split-plan-meetup"><MapPin size={16} /><div><small>{thai ? "กลับมาเจอกัน" : "Meet back up"}</small><strong>16:00 · {meetup}</strong></div></div>
          </div>
          <div className="stay-rooms sample-stay-rooms">
            <div className="sample-feature-heading"><BedDouble size={16} />{thai ? "ห้องพัก" : "Rooms"}</div>
            <p className="sample-stay-hotel">{hotel}</p>
            <div className="sample-room-line"><div><strong>{thai ? "ห้องทวิน" : "Twin room"}</strong><small>{thai ? "เมย์และนก" : "May and Nook"}</small></div><strong>{money.format(roomAmounts[0])}</strong></div>
            <div className="sample-room-line"><div><strong>{thai ? "ห้องเดี่ยว" : "Single room"}</strong><small>{thai ? "เจ" : "Jay"}</small></div><strong>{money.format(roomAmounts[1])}</strong></div>
            <p className="sample-stay-hotel">{secondStay}</p>
            <div className="sample-room-line"><div><strong>{thai ? "ห้องวิวทะเล" : "Ocean view room"}</strong><small>{thai ? "เฟิร์น" : "Fern"}</small></div><strong>{money.format(roomAmounts[2])}</strong></div>
          </div>
        </div>
      </div>
      <ol className="sr-only">
        <li><time>{travelPreviewTimes[0]}</time> {stops[0]}</li>
        <li><time>{travelPreviewTimes[1]}</time> {thai ? "เมย์และนก" : "May and Nook"} · {stops[1]}</li>
        <li><time>{travelPreviewTimes[1]}</time> {thai ? "เจและเฟิร์น" : "Jay and Fern"} · {stops[2]}</li>
        <li><time>{travelPreviewTimes[2]}</time> {thai ? "กลับมาเจอกัน" : "Meet back up"} · {meetup}</li>
      </ol>
    </section>
  );
}
