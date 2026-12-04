import { CalendarDays, MapPin, Route, Ticket, UsersRound, Utensils, Wallet } from "lucide-react";
import { travelPreviewTimes } from "@/components/travel-preview";
import type { Messages } from "@/lib/locale";

const plannerTabs = [
  { id: "itinerary", icon: Route },
  { id: "travelers", icon: UsersRound },
  { id: "bookings", icon: Ticket },
  { id: "budget", icon: Wallet },
] as const;

const stopCategories = ["ATTRACTION", "FOOD", "ATTRACTION"] as const;

export function SamplePlannerIllustration({ messages }: { messages: Messages }) {
  const { example, place, stops } = messages.copy.travelPreview;
  const dayLabel = messages.copy.plannerClient.dayIndex1.replace("{index1}", "1");
  const dayCount = messages.copy.plannerClient.dayCountOne.replace("{count}", "1");
  const travelerCount = messages.copy.plannerClient.travelerCountMany.replace("{count}", "2");
  const icons = { ATTRACTION: MapPin, FOOD: Utensils };

  return (
    <section className="auth-route-sample" aria-labelledby="auth-route-sample-title">
      <h2 id="auth-route-sample-title">{example}</h2>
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
            {stops.map((stop, index) => {
              const category = stopCategories[index] ?? "ATTRACTION";
              const Icon = icons[category];
              return (
                <article className="timeline-entry" key={stop}>
                  <div className="timeline-time">{travelPreviewTimes[index]}</div>
                  <span className="timeline-marker" data-category={category}><Icon size={16} /></span>
                  <h4 className="timeline-title">{stop}</h4>
                  <div className="timeline-entry-details">
                    <div className="timeline-meta"><span className="timeline-category">{messages.copy.plannerOptions.categories[category]}</span></div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
      <ol className="sr-only">
        {stops.map((stop, index) => <li key={stop}><time>{travelPreviewTimes[index]}</time> {stop}</li>)}
      </ol>
    </section>
  );
}
