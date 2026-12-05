import { BedDouble, CalendarDays, GitBranch, MapPin, Route, Ticket, UsersRound, Wallet } from "lucide-react";
import { travelPreviewTimes } from "@/components/travel-preview";
import type { Messages } from "@/lib/locale";

const plannerTabs = [
  { id: "itinerary", icon: Route },
  { id: "travelers", icon: UsersRound },
  { id: "bookings", icon: Ticket },
  { id: "budget", icon: Wallet },
] as const;

export function SamplePlannerIllustration({ messages, locale, className = "auth-route-sample" }: { messages: Messages; locale: string; className?: string }) {
  const thai = locale === "th";
  const { example, place, stops } = messages.copy.travelPreview;
  const dayLabel = messages.copy.plannerClient.dayIndex1.replace("{index1}", "1");
  const dayCount = messages.copy.plannerClient.dayCountOne.replace("{count}", "1");
  const travelerCount = messages.copy.plannerClient.travelerCountMany.replace("{count}", "4");
  const street = thai ? "เดินเล่นย่านโคมาจิ" : "Komachi Street";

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
              <div className="split-plan-route"><strong>{thai ? "เจและเฟิร์น" : "Jay and Fern"}</strong><div>12:30 · {street}</div></div>
            </div>
            <div className="split-plan-meetup"><MapPin size={16} /><div><small>{thai ? "กลับมาเจอกัน" : "Meet back up"}</small><strong>16:00 · {stops[2]}</strong></div></div>
          </div>
          <div className="stay-rooms sample-stay-rooms">
            <div className="sample-feature-heading"><BedDouble size={16} />{thai ? "ห้องพัก" : "Rooms"}</div>
            <p className="sample-stay-hotel">{thai ? "โรงแรมคามาคุระ" : "Kamakura Hotel"}</p>
            <div className="sample-room-line"><div><strong>{thai ? "ห้องทวิน" : "Twin room"}</strong><small>{thai ? "เมย์และนก" : "May and Nook"}</small></div><strong>¥12,000</strong></div>
            <div className="sample-room-line"><div><strong>{thai ? "ห้องเดี่ยว" : "Single room"}</strong><small>{thai ? "เจ" : "Jay"}</small></div><strong>¥8,000</strong></div>
            <p className="sample-stay-hotel">{thai ? "เอโนชิมะอินน์" : "Enoshima Inn"}</p>
            <div className="sample-room-line"><div><strong>{thai ? "ห้องวิวทะเล" : "Ocean view room"}</strong><small>{thai ? "เฟิร์น" : "Fern"}</small></div><strong>¥10,000</strong></div>
          </div>
        </div>
      </div>
      <ol className="sr-only">
        <li><time>{travelPreviewTimes[0]}</time> {stops[0]}</li>
        <li><time>{travelPreviewTimes[1]}</time> {thai ? "เมย์และนก" : "May and Nook"} · {stops[1]}</li>
        <li><time>{travelPreviewTimes[1]}</time> {thai ? "เจและเฟิร์น" : "Jay and Fern"} · {street}</li>
        <li><time>{travelPreviewTimes[2]}</time> {thai ? "กลับมาเจอกัน" : "Meet back up"} · {stops[2]}</li>
      </ol>
    </section>
  );
}
