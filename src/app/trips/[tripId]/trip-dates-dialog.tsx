"use client";

import { translate } from "@/lib/messages";
import { useId, useState, type FormEvent } from "react";
import { CalendarPlus, CalendarRange } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { addCalendarDays, itineraryDateKeys, localDateKey, parseDateKey } from "@/lib/trip-dates";
import { addTripDates } from "./actions";
import type { DayRecord } from "./types";
import { localizeUserMessage } from "@/lib/localize-message";
import { useToast } from "@/components/ui/toast";

export function TripDatesDialog({ tripId, days, locale, onClose, onSaved }: {
  tripId: string;
  days: DayRecord[];
  locale: string;
  onClose: () => void;
  onSaved: (dayId: string) => void;
}) {
  const formId = useId();
  const thai = locale === "th";
  const lastDay = days.at(-1)?.date;
  const [startDate, setStartDate] = useState(() => lastDay ? addCalendarDays(lastDay, 1) : localDateKey());
  const [endDate, setEndDate] = useState("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const selectedEnd = endDate || startDate;
  const start = parseDateKey(startDate);
  const end = parseDateKey(selectedEnd);
  const validSelection = Boolean(start && end && end >= start);
  const calendar = validSelection && start && end
    ? itineraryDateKeys(start, end, parseDateKey(days[0]?.date) ?? undefined, parseDateKey(lastDay) ?? undefined)
    : null;
  const planned = new Set(days.map(({ date }) => date));
  const added = calendar?.filter((date) => !planned.has(date)) ?? [];
  const fillsGaps = added.some((date) => date < startDate || date > selectedEnd);
  const addedDateMessage = fillsGaps
    ? added.length === 1 ? "addedDaysIncludingGapDatesOne" : "addedDaysIncludingGapDatesMany"
    : added.length === 1 ? "addedDaysOne" : "addedDaysMany";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !calendar) return;
    setSaving(true);
    try {
      const result = await addTripDates(tripId, startDate, endDate || undefined);
      if (result.ok && result.dayId) {
        if (added.length) toast({ kind: "success", message: translate(locale, "tripDatesDialog", added.length === 1 ? "oneDateAdded" : "multipleDatesAdded", { count: added.length }) });
        onSaved(result.dayId);
      } else {
        toast({ kind: "error", message: localizeUserMessage(result.error ?? Object.values(result.fieldErrors ?? {})[0] ?? translate(locale, "tripDatesDialog", "couldNotAddThoseDates"), locale, translate(locale, "tripDatesDialog", "couldNotAddThoseDates")) ?? translate(locale, "tripDatesDialog", "couldNotAddThoseDates") });
      }
    } catch {
      toast({ kind: "error", message: translate(thai, "tripDatesDialog", "couldNotAddThoseDatesTryAgain") });
    } finally {
      setSaving(false);
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
    <AppDialog title={translate(thai, "tripDatesDialog", "addTripDates")} icon={<CalendarRange />} closeLabel={translate(thai, "tripDatesDialog", "close")} closeDisabled={saving}>
      <form id={formId} className="app-dialog-body planner-form" onSubmit={submit}>
        <div className="form-row">
          <label className="planner-field"><span>{translate(thai, "tripDatesDialog", "firstDate")}</span><Input type="date" required value={startDate}
            onChange={(event) => setStartDate(event.target.value)} disabled={saving} /></label>
          <label className="planner-field"><span>{translate(thai, "tripDatesDialog", "lastDate")}</span><Input type="date" value={selectedEnd} min={startDate || undefined}
            onChange={(event) => setEndDate(event.target.value)} disabled={saving} /></label>
        </div>
        <div className="date-preview" aria-live="polite">
          <CalendarPlus size={16} aria-hidden="true" />
          <span>{!validSelection ? (translate(thai, "tripDatesDialog", "chooseALastDateOnOrAfterTheFirstDate"))
            : !calendar ? (translate(thai, "tripDatesDialog", "tripsCanSpanUpTo366Days"))
              : !added.length ? (translate(thai, "tripDatesDialog", "theseDatesAreAlreadyInTheItinerary"))
                : translate(locale, "tripDatesDialog", addedDateMessage, { count: added.length })}</span>
        </div>
      </form>
      <div className="app-dialog-footer">
        <DialogClose asChild><Button type="button" variant="outline" disabled={saving}>{translate(thai, "tripDatesDialog", "cancel")}</Button></DialogClose>
        <Button type="submit" form={formId} disabled={saving || !calendar}>{saving ? (translate(thai, "tripDatesDialog", "saving")) : calendar && !added.length ? (translate(thai, "tripDatesDialog", "goToDate")) : (translate(thai, "tripDatesDialog", "addDates"))}</Button>
      </div>
    </AppDialog>
  </Dialog>;
}
