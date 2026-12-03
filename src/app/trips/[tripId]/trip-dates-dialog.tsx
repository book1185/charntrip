"use client";

import { useId, useState, type FormEvent } from "react";
import { CalendarPlus, CalendarRange } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { addCalendarDays, itineraryDateKeys, localDateKey, parseDateKey } from "@/lib/trip-dates";
import { addTripDates } from "./actions";
import type { DayRecord } from "./types";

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
  const [message, setMessage] = useState("");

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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !calendar) return;
    setMessage("");
    setSaving(true);
    try {
      const result = await addTripDates(tripId, startDate, endDate || undefined);
      if (result.ok && result.dayId) onSaved(result.dayId);
      else setMessage(result.error ?? Object.values(result.fieldErrors ?? {})[0] ?? "Could not add those dates.");
    } catch {
      setMessage("Could not add those dates. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
    <AppDialog title={thai ? "เพิ่มวันเดินทาง" : "Add trip dates"} icon={<CalendarRange />} closeLabel={thai ? "ปิด" : "Close"} closeDisabled={saving}>
      <form id={formId} className="app-dialog-body planner-form" onSubmit={submit}>
        <div className="form-row">
          <label className="planner-field"><span>{thai ? "วันแรก" : "First date"}</span><Input type="date" required value={startDate}
            onChange={(event) => { setStartDate(event.target.value); setMessage(""); }} disabled={saving} /></label>
          <label className="planner-field"><span>{thai ? "วันสุดท้าย" : "Last date"}</span><Input type="date" value={selectedEnd} min={startDate || undefined}
            onChange={(event) => { setEndDate(event.target.value); setMessage(""); }} disabled={saving} /></label>
        </div>
        <div className="date-preview" aria-live="polite">
          <CalendarPlus size={16} aria-hidden="true" />
          <span>{!validSelection ? (thai ? "วันสุดท้ายต้องตรงกับหรืออยู่หลังวันแรก" : "Choose a last date on or after the first date.")
            : !calendar ? (thai ? "ทริปยาวได้ไม่เกิน 366 วัน" : "Trips can span up to 366 days.")
              : !added.length ? (thai ? "วันที่เลือกอยู่ในแผนแล้ว" : "These dates are already in the itinerary.")
                : thai ? `เพิ่ม ${added.length} วัน${fillsGaps ? " รวมวันที่อยู่ระหว่างช่วงที่เลือกกับวันเดิม" : ""}`
                  : `${added.length} day${added.length === 1 ? "" : "s"} to add${fillsGaps ? ", including dates in between" : ""}`}</span>
        </div>
        {message && <p className="field-error" role="alert">{message}</p>}
      </form>
      <div className="app-dialog-footer">
        <DialogClose asChild><Button type="button" variant="outline" disabled={saving}>{thai ? "ยกเลิก" : "Cancel"}</Button></DialogClose>
        <Button type="submit" form={formId} disabled={saving || !calendar}>{saving ? (thai ? "กำลังบันทึก…" : "Saving…") : calendar && !added.length ? (thai ? "ไปยังวันที่" : "Go to date") : (thai ? "เพิ่มวันที่" : "Add dates")}</Button>
      </div>
    </AppDialog>
  </Dialog>;
}
