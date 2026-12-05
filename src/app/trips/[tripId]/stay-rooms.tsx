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
import { bookingCostTarget, costDisplayStatus, formatMoney, statusName, toCents } from "./planner-money";
import type { BookingRecord, BookingRoomRecord, MoneyEntryRecord, TripRecord } from "./types";

export function StayRooms({ booking, trip, availableCosts, canEdit, locale, onEditCost }: {
  booking: BookingRecord;
  trip: TripRecord;
  availableCosts: MoneyEntryRecord[];
  canEdit: boolean;
  locale: string;
  onEditCost: (button: HTMLButtonElement, cost: MoneyEntryRecord) => void;
}) {
  const thai = locale === "th";
  const copy = (english: string, th: string) => thai ? th : english;
  const router = useRouter();
  const toast = useToast();
  const formId = useId();
  const currencyId = useId();
  const costPickerId = useId();
  const options = useRef<HTMLDetailsElement>(null);
  const [draft, setDraft] = useState<BookingRoomRecord | "new" | null>(null);
  const [removing, setRemoving] = useState<BookingRoomRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [guestError, setGuestError] = useState("");
  const [costError, setCostError] = useState("");
  const [guestIds, setGuestIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [selectedCostId, setSelectedCostId] = useState("");
  const [dates, setDates] = useState({ start: "", end: "" });
  const [priceDraft, setPriceDraft] = useState("");
  const [priceBasis, setPriceBasis] = useState("total");
  const [currency, setCurrency] = useState(trip.currency);
  const rooms = booking.rooms ?? [];
  const roomCost = (room: BookingRoomRecord) => trip.moneyEntries.find(({ id }) => id === room.costId);
  const roomRows = [
    ...rooms.map((entry) => ({ key: entry.id, entry, cost: roomCost(entry), name: entry.title })),
    ...availableCosts.filter(({ category }) => category === "LODGING").map((cost) => ({
      key: cost.id, entry: null, cost, name: cost.title,
    })),
  ];
  const room = draft && draft !== "new" ? draft : null;
  const existingCost = room && roomCost(room);
  const usingSavedCost = Boolean(existingCost || selectedCostId);
  const guestsRequired = copy("Select at least one traveler from this trip.", "เลือกผู้ร่วมทริปอย่างน้อย 1 คน");
  const date = (key: string) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));
  const failed = copy("Couldn’t save the room. Try again.", "บันทึกห้องพักไม่ได้ ลองอีกครั้ง");
  const nights = dayOffset(new Date(dates.start || booking.startDate), new Date(dates.end || booking.endDate));
  const priceCents = /^\d{1,9}(\.\d{1,2})?$/.test(priceDraft.trim()) ? toCents(priceDraft) : 0;
  const previewTotal = priceCents * (priceBasis === "nightly" ? Math.max(nights, 0) : 1);

  function open(value: BookingRoomRecord | "new", cost?: MoneyEntryRecord) {
    setError("");
    setGuestError("");
    setCostError("");
    setTitle(value === "new" ? cost?.title.slice(0, 140) ?? "" : value.title);
    setSelectedCostId(cost?.id ?? "");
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
    if (!guestIds.length) {
      setGuestError(guestsRequired);
      return;
    }
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "");
    setBusy(true);
    setError("");
    setGuestError("");
    setCostError("");
    try {
      const result = await saveStayRoom(trip.id, booking.id, {
        id: room?.id, title: read("title"), startDate: read("startDate"), endDate: read("endDate"),
        travelerIds: guestIds, price: read("price"), priceBasis: read("priceBasis"), currency: read("currency"),
        existingCostId: selectedCostId || undefined,
      });
      if (!result.ok) {
        if (result.fieldErrors?.dates && options.current) options.current.open = true;
        if (result.fieldErrors?.guests) {
          setGuestError(guestsRequired);
          return;
        }
        if (result.fieldErrors?.existingCost) {
          setCostError(copy("This cost is no longer available. Choose a different cost or enter a new price.", "เลือกค่าใช้จ่ายรายการอื่น หรือกรอกราคาใหม่"));
          return;
        }
        setError(result.fieldErrors?.dates ? copy("Choose at least one night within the hotel dates.", "เลือกอย่างน้อย 1 คืนภายในช่วงที่จองโรงแรม")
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

  if (!roomRows.length && !canEdit) return null;
  return <section className="stay-rooms" aria-label={copy("Rooms", "ห้องพัก")}>
    <div className="stay-rooms-heading">
      <h5><BedDouble size={17} aria-hidden="true" />{copy("Rooms", "ห้องพัก")}</h5>
      {canEdit && <Button type="button" variant="ghost" onClick={() => open("new")}><Plus />{copy("Add room", "เพิ่มห้องพัก")}</Button>}
    </div>
    {roomRows.length > 0 && <ul className="stay-room-list">
      {roomRows.map(({ key, entry, cost, name }) => {
        const guests = entry ? trip.travelers.filter(({ id }) => entry.travelerIds.includes(id)) : [];
        const status = cost && costDisplayStatus(cost);
        const start = entry?.startDate ?? booking.startDate;
        const end = entry?.endDate ?? booking.endDate;
        const nights = dayOffset(new Date(start), new Date(end));
        return <li className="stay-room-row" id={cost && bookingCostTarget(cost.id)} tabIndex={cost ? -1 : undefined} key={key}>
          <div className="stay-room-copy">
            {canEdit && guests.length > 0 ? <button type="button" className="stay-room-name" onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              open(entry ?? "new", entry ? undefined : cost);
            }} aria-label={`${copy("Edit room", "แก้ไขห้อง")}: ${name}`}>{name}</button>
              : <strong className="stay-room-name">{name}</strong>}
            {entry && <span>{date(start)} – {date(end)} · {thai ? `${nights} คืน` : `${nights} ${nights === 1 ? "night" : "nights"}`}</span>}
            {guests.length > 0 || !canEdit ? (
              <div className="stay-room-guests"><TravelerAvatarStack travelers={guests} size="small" /><span>{guests.map(({ name }) => name).join(", ") || copy("No guests assigned", "ยังไม่ได้เลือกผู้เข้าพัก")}</span></div>
            ) : (
              <Button type="button" variant="ghost" className="stay-room-assign" onClick={(event) => {
                event.currentTarget.focus({ preventScroll: true });
                open(entry ?? "new", entry ? undefined : cost);
              }} aria-label={`${copy("Assign guests", "เลือกผู้เข้าพัก")}: ${name}`}>{copy("Assign guests", "เลือกผู้เข้าพัก")}</Button>
            )}
          </div>
          <div className="stay-room-price">
            {cost && (canEdit ? <Button type="button" variant="ghost" onClick={(event) => onEditCost(event.currentTarget, cost)} aria-label={`${copy("Edit room cost", "แก้ไขค่าห้อง")}: ${name}`}>{formatMoney(toCents(cost.amount), cost.currency, locale)}</Button>
              : <strong>{formatMoney(toCents(cost.amount), cost.currency, locale)}</strong>)}
            {!cost && <span>{copy("No price yet", "ยังไม่มีราคา")}</span>}
            {status && <span className={`cost-state cost-state--${status.toLowerCase()}`}>{statusName(status, locale)}</span>}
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
      {draft && <AppDialog locale={locale} placement="editor" title={room ? copy("Edit room", "แก้ไขห้องพัก") : selectedCostId ? copy("Assign guests", "เลือกผู้เข้าพัก") : copy("Add room", "เพิ่มห้องพัก")}
        description={booking.title} icon={<BedDouble />} closeDisabled={busy}>
        <div className="app-dialog-body">
          <form id={formId} className="planner-form" onSubmit={submit}>
            {!existingCost && availableCosts.length > 0 && <div className="planner-field">
              <label htmlFor={costPickerId}>{copy("Use a saved booking cost", "ใช้ค่าใช้จ่ายที่บันทึกไว้")}</label>
              <Select value={selectedCostId || "none"} disabled={busy} onValueChange={(value) => {
                const cost = availableCosts.find(({ id }) => id === value);
                const previousCost = availableCosts.find(({ id }) => id === selectedCostId);
                if (!title.trim() || title === previousCost?.title) setTitle(cost?.title ?? "");
                setSelectedCostId(cost?.id ?? "");
                setCostError("");
              }}>
                <SelectTrigger id={costPickerId} aria-invalid={Boolean(costError)}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{copy("Enter a price or leave it blank", "กรอกราคาเองหรือเว้นว่าง")}</SelectItem>
                  {availableCosts.map((cost) => <SelectItem key={cost.id} value={cost.id}>{cost.title} · {formatMoney(toCents(cost.amount), cost.currency, locale)}</SelectItem>)}
                </SelectContent>
              </Select>
              {costError && <p role="alert" className="text-destructive">{costError}</p>}
            </div>}
            <label className="planner-field">{copy("Room name or type", "ชื่อหรือประเภทห้อง")}<Input name="title" required maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={copy("Twin room", "ห้องเตียงคู่")} disabled={busy} /></label>
            <fieldset className="stay-room-guest-picker">
              <legend>{copy("Room guests", "ผู้เข้าพัก")}</legend>
              {trip.travelers.map((person) => <div className="stay-room-guest-option" key={person.id}>
                <Checkbox id={`${formId}-${person.id}`} checked={guestIds.includes(person.id)} disabled={busy} onCheckedChange={(checked) => {
                  setGuestError("");
                  setGuestIds((ids) => checked === true ? [...new Set([...ids, person.id])] : ids.filter((id) => id !== person.id));
                }} />
                <label htmlFor={`${formId}-${person.id}`}>{person.name}</label>
              </div>)}
              {!trip.travelers.length && <small>{copy("Add people in Travelers first.", "เพิ่มรายชื่อในเมนูผู้ร่วมทริปก่อน")}</small>}
              {guestError && <p role="alert" className="text-destructive">{guestError}</p>}
            </fieldset>
            {usingSavedCost ? <p className="field-hint">{copy("Manage the saved price and split in Budget.", "จัดการราคาและส่วนแบ่งที่บันทึกไว้ในงบประมาณ")}</p> : <>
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
                <span>{usingSavedCost ? copy("Room dates", "วันที่เข้าพัก") : copy("Dates and price options", "วันที่เข้าพักและตัวเลือกราคา")}
                  <small>{date(dates.start || booking.startDate)} – {date(dates.end || booking.endDate)}</small>
                </span>
              </summary>
              <div className="form-row" onInvalid={() => { if (options.current) options.current.open = true; }}>
                <label className="planner-field">{copy("Check in", "เช็กอิน")}<Input name="startDate" type="date" min={booking.startDate} max={booking.endDate} value={dates.start} onChange={(event) => setDates({ ...dates, start: event.target.value })} disabled={busy} /></label>
                <label className="planner-field">{copy("Checkout", "เช็กเอาต์")}<Input name="endDate" type="date" min={booking.startDate} max={booking.endDate} value={dates.end} onChange={(event) => setDates({ ...dates, end: event.target.value })} disabled={busy} /></label>
              </div>
              <small>{copy("Leave blank to use the hotel dates.", "เว้นว่างเพื่อใช้วันที่จองโรงแรม")}</small>
              {!usingSavedCost && <div className="stay-room-price-fields">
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
          <Button form={formId} type="submit" disabled={busy || trip.travelers.length === 0}>{busy ? copy("Saving…", "กำลังบันทึก…") : copy("Save room", "บันทึกห้องพัก")}</Button>
        </div>
      </AppDialog>}
    </Dialog>
    <ConfirmDialog locale={locale} confirmation={removing && {
      title: copy("Remove this room?", "นำห้องพักนี้ออกหรือไม่"),
      description: copy("Guest assignments will be removed. Any saved room cost stays in Budget.", "ระบบจะลบการระบุผู้เข้าพัก ค่าห้องที่บันทึกไว้จะยังอยู่ในงบประมาณ"),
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
