import { GitBranch, MapPin } from "lucide-react";
import { TravelerAvatarStack } from "@/components/traveler-avatar-stack";
import type { DayRecord, ItemRecord, TravelerRecord } from "./types";

export function SplitPlanOverview({ day, items, travelers, locale }: {
  day: DayRecord;
  items: ItemRecord[];
  travelers: TravelerRecord[];
  locale: string;
}) {
  const thai = locale === "th";
  const segments: { stops: ItemRecord[]; meetup?: ItemRecord }[] = [];
  let stops: ItemRecord[] = [];
  for (const item of items) {
    const isShared = item.attendanceMode === "FOLLOW_DAY" ||
      (day.travelerIds.length > 0 && day.travelerIds.every((id) => item.travelerIds.includes(id)));
    if (isShared) {
      if (stops.length) segments.push({ stops, meetup: item });
      stops = [];
    } else if (item.travelerIds.length) {
      stops.push(item);
    }
  }
  if (stops.length) segments.push({ stops });

  return segments.map(({ stops, meetup }) => {
    const groups = new Map<string, ItemRecord[]>();
    for (const stop of stops) {
      const key = JSON.stringify([...stop.travelerIds].sort());
      groups.set(key, [...(groups.get(key) ?? []), stop]);
    }
    if (groups.size < 2) return null;
    const seen = new Set<string>();
    for (const route of groups.values()) {
      for (const travelerId of route[0].travelerIds) {
        if (seen.has(travelerId)) return null;
        seen.add(travelerId);
      }
    }
    const meetupIds = meetup?.attendanceMode === "FOLLOW_DAY" ? day.travelerIds : meetup?.travelerIds;
    const rejoins = meetup && [...seen].every((id) => meetupIds?.includes(id));
    return <details key={stops[0].id} className="split-plan" open>
      <summary><GitBranch size={17} aria-hidden="true" />{thai ? "แผนแยกกลุ่ม" : "Split plans"}</summary>
      <div className="split-plan-routes">
        {[...groups.values()].map((route) => {
          const group = travelers.filter(({ id }) => route[0].travelerIds.includes(id));
          return <div className="split-plan-route" key={route[0].id}>
            <div className="split-plan-people"><TravelerAvatarStack travelers={group} size="small" /><strong>{group.map(({ name }) => name).join(", ")}</strong></div>
            <ol>{route.map((stop) => <li key={stop.id}>{stop.startTime && <time>{stop.startTime}</time>}<span>{stop.title}</span></li>)}</ol>
          </div>;
        })}
      </div>
      {rejoins && <div className="split-plan-meetup">
        <MapPin size={16} aria-hidden="true" />
        <div><small>{thai ? "กลับมาเจอกัน" : "Meet back up"}</small><strong>{meetup.startTime && <time>{meetup.startTime} </time>}{meetup.title}</strong></div>
      </div>}
    </details>;
  });
}
