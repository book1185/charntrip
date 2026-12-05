"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BedDouble, CalendarDays, Plus, Trash2 } from "lucide-react";
import { CurrencyPicker } from "@/components/currency-picker";
import { TravelerAvatarStack } from "@/components/traveler-avatar-stack";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { dayOffset } from "@/lib/trip-dates";
import { removeStayRoom, saveStayRoom } from "./actions";
import { formatMoney, toCents } from "./planner-money";
import type { BookingRecord, BookingRoomRecord, MoneyEntryRecord, TripRecord } from "./types";

export function StayRooms({ booking, trip, canEdit, locale, onEditCost }: {
  booking: BookingRecord;
  trip: TripRecord;
  canEdit: boolean;
  locale: string;
  onEditCost?: (button: HTMLButtonElement, cost: MoneyEntryRecord) => void;
}) {
  const thai = locale === "th";
  const copy = (english: string, th: string) => thai ? th : english;
  const router = useRouter();
  const toast = useToast();
  const formId = useId();
  const currencyId = useId();
  const options = useRef<HTMLDetailsElement>(null);
  const [draft, setDraft] = useState<BookingRoomRecord | "new" | null>(null);
  const [removing, setRemoving] = useState<BookingRoomRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [guestIds, setGuestIds] = useState<string[]>([]);
  const [dates, setDates] = useState({ start: "", end: "" });
  const [priceDraft, setPriceDraft] = useState("");
  const [priceBasis, setPriceBasis] = useState("total");
  const [currency, setCurrency] = useState(trip.currency);
  const rooms = booking.rooms ?? [];
  const roomCost = (room: BookingRoomRecord) => trip.moneyEntries.find(({ id }) => id === room.costId);
  const room = draft && draft !== "new" ? draft : null;
  const existingCost = room && roomCost(room);
  const date = (key: string) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));
  const failed = copy("Couldn’t save the room. Try again.", "บันทึกห้องพักไม่ได้ ลองอีกครั้ง");
  const nights = dayOffset(new Date(dates.start || booking.startDate), new Date(dates.end || booking.endDate));
  const priceCents = /^\d{1,9}(\.\d{1,2})?$/.test(priceDraft.trim()) ? toCents(priceDraft) : 0;
  const previewTotal = priceCents * (priceBasis === "nightly" ? Math.max(nights, 0) : 1);

  function open(value: BookingRoomRecord | "new") {
    setError("");
    setGuestIds(value === "new" ? (trip.travelers.length === 1 ? [trip.travelers[0].id] : []) : value.travelerIds);
    setDates(value === "new" ? { start: "", end: "" } : { start: value.startDate ?? "", end: value.endDate ?? "" });
    setPriceDraft("");
    setPriceBasis("total");
    setCurrency(trip.currency);
    setDraft(value);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "");
    setBusy(true);
    setError("");
    try {
      const result = await saveStayRoom(trip.id, booking.id, {
        id: room?.id, title: read("title"), startDate: read("startDate"), endDate: read("endDate"),
        travelerIds: guestIds, price: read("price"), priceBasis: read("priceBasis"), currency: read("currency"),
      });
      if (!result.ok) {
        if (result.fieldErrors?.dates && options.current) options.current.open = true;
        setError(result.fieldErrors?.dates ? copy("Choose at least one night within the hotel dates.", "เลือกอย่างน้อย 1 คืนภายในช่วงที่จองโรงแรม")
          : result.fieldErrors?.guests ? copy("Select at least one traveler from this trip.", "เลือกผู้ร่วมทริปอย่างน้อย 1 คน")
          : result.fieldErrors?.price ? copy("Enter a valid room price and currency.", "กรอกราคาและสกุลเงินของห้องพักให้ถูกต้อง")
          : failed);
        return;
      }
      setDraft(null);
      router.refresh();
      toast({ kind: "success", message: copy("Room saved.", "บันทึกห้องพักแล้ว") });
    } catch {
      setError(failed);
    } finally {
      setBusy(false);
    }
  }

  if (!rooms.length && !canEdit) return null;
  return <section className="stay-rooms" aria-label={copy("Rooms", "ห้องพัก")}>
    <div className="stay-rooms-heading">
      <h5><BedDouble size={17} aria-hidden="true" />{copy("Rooms", "ห้องพัก")}</h5>
      {canEdit && <Button type="button" variant="ghost" onClick={() => open("new")}><Plus />{copy("Add room", "เพิ่มห้องพัก")}</Button>}
    </div>
    {rooms.length > 0 && <ul className="stay-room-list">
      {rooms.map((entry) => {
        const guests = trip.travelers.filter(({ id }) => entry.travelerIds.includes(id));
        const cost = roomCost(entry);
        const start = entry.startDate ?? booking.startDate;
        const end = entry.endDate ?? booking.endDate;
        const nights = dayOffset(new Date(start), new Date(end));
        return <li className="stay-room-row" key={entry.id}>
          <div className="stay-room-copy">
            {canEdit ? <Button variant="ghost" className="stay-room-name" type="button" onClick={() => open(entry)}>{entry.title}</Button> : <strong>{entry.title}</strong>}
            <span>{date(start)} – {date(end)} · {thai ? `${nights} คืน` : `${nights} ${nights === 1 ? "night" : "nights"}`}</span>
            <div className="stay-room-guests"><TravelerAvatarStack travelers={guests} size="small" /><span>{guests.map(({ name }) => name).join(", ") || copy("No guests assigned", "ยังไม่ได้เลือกผู้เข้าพัก")}</span></div>
          </div>
          <div className="stay-room-price">
            {cost && (canEdit && onEditCost ? <Button type="button" variant="ghost" onClick={(event) => onEditCost(event.currentTarget, cost)} aria-label={`${copy("Edit room cost", "แก้ไขค่าห้อง")}: ${entry.title}`}>{formatMoney(toCents(cost.amount), cost.currency, locale)}</Button>
              : <strong>{formatMoney(toCents(cost.amount), cost.currency, locale)}</strong>)}
            {!cost && <span>{copy("No price yet", "ยังไม่มีราคา")}</span>}
            {Boolean(cost?.shares.length) && <span className="stay-room-split-label">{copy("Room cost split", "ส่วนแบ่งค่าห้อง")}</span>}
            {cost?.shares.map((share) => <span className="stay-room-share" key={share.travelerId}>
              <span>{share.travelerName}</span>
              <span>{formatMoney(toCents(share.amount), cost.currency, locale)}</span>
            </span>)}
          </div>
        </li>;
      })}
    </ul>}
    <Dialog open={draft !== null} onOpenChange={(open) => { if (!open && !busy) setDraft(null); }}>
      {draft && <AppDialog locale={locale} placement="editor" title={room ? copy("Edit room", "แก้ไขห้องพัก") : copy("Add room", "เพิ่มห้องพัก")}
        description={booking.title} icon={<BedDouble />} closeDisabled={busy}>
        <div className="app-dialog-body">
          <form id={formId} className="planner-form" onSubmit={submit}>
            <label className="planner-field">{copy("Room name or type", "ชื่อหรือประเภทห้อง")}<Input name="title" required maxLength={140} defaultValue={room?.title} placeholder={copy("Twin room", "ห้องเตียงคู่")} disabled={busy} /></label>
            <fieldset className="stay-room-guest-picker">
              <legend>{copy("Who’s in this room?", "ใครพักห้องนี้")}</legend>
              {trip.travelers.map((person) => <label className="check-row" key={person.id}>
                <Checkbox checked={guestIds.includes(person.id)} disabled={busy} onCheckedChange={(checked) => setGuestIds((ids) => checked === true ? [...ids, person.id] : ids.filter((id) => id !== person.id))} />
                <span>{person.name}</span>
              </label>)}
              {!trip.travelers.length && <small>{copy("Add people in Travelers first.", "เพิ่มรายชื่อในเมนูผู้ร่วมทริปก่อน")}</small>}
            </fieldset>
            {existingCost ? <p className="field-hint">{copy("Edit the price or shares in Budget. Guest changes leave saved shares as entered.", "แก้ราคาและส่วนแบ่งได้ในงบประมาณ การเปลี่ยนผู้เข้าพักจะไม่แก้ส่วนแบ่งที่บันทึกไว้")}</p> : <>
              <div className="stay-room-price-entry">
                <label className="planner-field">
                  {priceBasis === "nightly" ? copy("Price per night", "ราคาต่อคืน") : copy("Room total", "ค่าห้องรวม")}
                  <Input name="price" inputMode="decimal" placeholder={copy("Optional", "ไม่บังคับ")} value={priceDraft}
                    onChange={(event) => setPriceDraft(event.target.value)} disabled={busy} />
                </label>
                <div className="stay-room-currency-field">
                  <label htmlFor={currencyId}>{copy("Currency", "สกุลเงิน")}</label>
                  <CurrencyPicker id={currencyId} defaultValue={currency} locale={locale} compact onChange={setCurrency} disabled={busy} />
                </div>
              </div>
              {previewTotal > 0 && priceBasis === "nightly" && <div className="stay-room-total" aria-live="polite">
                <span>{copy("Room total", "ค่าห้องรวม")} · {thai ? `${nights} คืน` : `${nights} ${nights === 1 ? "night" : "nights"}`}</span>
                <strong>{formatMoney(previewTotal, currency, locale)}</strong>
              </div>}
              {previewTotal > 0 && <p className="field-hint">{copy("Split equally among the selected guests.", "หารเท่ากันในกลุ่มผู้เข้าพักที่เลือก")}</p>}
            </>}
            <details ref={options} className="stay-room-dates" open={room?.startDate || room?.endDate ? true : undefined}>
              <summary>
                <CalendarDays size={16} aria-hidden="true" />
                <span>{existingCost ? copy("Room dates", "วันที่เข้าพัก") : copy("Dates and price options", "วันที่เข้าพักและตัวเลือกราคา")}
                  <small>{date(dates.start || booking.startDate)} – {date(dates.end || booking.endDate)}</small>
                </span>
              </summary>
              <div className="form-row" onInvalid={() => { if (options.current) options.current.open = true; }}>
                <label className="planner-field">{copy("Check in", "เช็กอิน")}<Input name="startDate" type="date" min={booking.startDate} max={booking.endDate} value={dates.start} onChange={(event) => setDates({ ...dates, start: event.target.value })} disabled={busy} /></label>
                <label className="planner-field">{copy("Checkout", "เช็กเอาต์")}<Input name="endDate" type="date" min={booking.startDate} max={booking.endDate} value={dates.end} onChange={(event) => setDates({ ...dates, end: event.target.value })} disabled={busy} /></label>
              </div>
              <small>{copy("Leave blank to use the hotel dates.", "เว้นว่างเพื่อใช้วันที่จองโรงแรม")}</small>
              {!existingCost && <div className="stay-room-price-fields">
                <label className="planner-field">{copy("Price basis", "วิธีคิดราคา")}
                  <Select name="priceBasis" value={priceBasis} onValueChange={setPriceBasis} disabled={busy}>
                    <SelectTrigger aria-label={copy("Price basis", "วิธีคิดราคา")}><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="total">{copy("Room total", "ราคาทั้งห้อง")}</SelectItem><SelectItem value="nightly">{copy("Per night", "ต่อคืน")}</SelectItem></SelectContent>
                  </Select>
                </label>
              </div>}
            </details>
            {error && <p role="alert" className="text-destructive">{error}</p>}
          </form>
        </div>
        <div className="app-dialog-footer">
          {room && <Button type="button" variant="ghost" disabled={busy} onClick={() => setRemoving(room)}><Trash2 />{copy("Remove room", "นำห้องออก")}</Button>}
          <DialogClose asChild><Button type="button" variant="outline" disabled={busy}>{copy("Cancel", "ยกเลิก")}</Button></DialogClose>
          <Button form={formId} type="submit" disabled={busy || guestIds.length === 0}>{busy ? copy("Saving…", "กำลังบันทึก…") : copy("Save room", "บันทึกห้องพัก")}</Button>
        </div>
      </AppDialog>}
    </Dialog>
    <ConfirmDialog locale={locale} confirmation={removing && {
      title: copy("Remove this room?", "นำห้องพักนี้ออกหรือไม่"),
      description: copy("Any saved room cost stays in Budget.", "ค่าห้องที่บันทึกไว้จะยังอยู่ในงบประมาณ"),
      actionLabel: copy("Remove room", "นำห้องออก"),
      run: async () => {
        const result = await removeStayRoom(trip.id, booking.id, removing.id);
        if (!result.ok) return result;
        setDraft(null);
        router.refresh();
        return result;
      },
    }} onClose={() => setRemoving(null)} />
  </section>;
}
