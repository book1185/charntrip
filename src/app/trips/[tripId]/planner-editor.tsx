"use client";

import { cloneElement, useId, useState, type FormEvent, type InputHTMLAttributes, type ReactElement, type ReactNode } from "react";
import { BedDouble, CalendarDays, CarFront, ChevronDown, Clock, Globe2, Link2, MapPin, MapPinned, Palette, Paperclip, Plus, Ticket, Trash2, Users, Wallet, type LucideIcon } from "lucide-react";
import { BookingIconGlyph } from "@/components/booking-icon";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { ConfirmDialog, type Confirmation } from "@/components/ui/confirm-dialog";
import { AppDialog } from "@/components/ui/app-dialog";
import { Input } from "@/components/ui/input";
import { ImageUploadField } from "@/components/image-upload-field";
import { FileAttachmentsField } from "@/components/file-attachments-field";
import { CurrencyPicker } from "@/components/currency-picker";
import { DEFAULT_TRIP_CURRENCY, parseCurrency } from "@/lib/currency";
import { bookingIconGroups, defaultBookingIcon, type BookingIcon, type BookingKind } from "@/lib/booking-icons";
import { addCalendarDays, dayOffset, parseDateKey } from "@/lib/trip-dates";
import { cn } from "@/lib/utils";
import { saveTraveler, deleteBooking, saveBooking, saveItem, saveMoneyEntry, updateDay, updateTrip } from "./actions";
import { transportModeGroups } from "./transport-modes";
import { TimeZoneField } from "./time-zone-field";
import type { ActionResult, BookingRecord, EditorState, MoneyPaymentRecord, MoneyEntryRecord, TripRecord } from "./types";

type Props = {
  trip: TripRecord;
  locale: string;
  editor: EditorState | null;
  selectedDayId: string | null;
  canEdit: boolean;
  onClose: () => void;
  onSaved: (dayId?: string) => void;
};

type PaymentDraft = { amount: string; payerId: string; paidAt: string; note: string };

function paymentDrafts(payments: MoneyPaymentRecord[] | undefined): PaymentDraft[] {
  return payments?.map((payment) => ({
    amount: payment.amount,
    payerId: payment.payerId ?? "",
    paidAt: payment.paidAt ?? "",
    note: payment.note ?? "",
  })) ?? [];
}

const itemCategories = [
  ["ACTIVITY", "Activity"], ["ATTRACTION", "Attraction"], ["FOOD", "Food"], ["TRANSPORT", "Transport"], ["NOTE", "Note"], ["OTHER", "Other"],
];
const moneyCategories = [
  ["LODGING", "Lodging"], ["TRANSPORT", "Transport"], ["FOOD", "Food"], ["ACTIVITIES", "Activities"], ["OTHER", "Other"],
];
const paymentOptions = [["UNPAID", "Unpaid"], ["PARTIAL", "Partially paid"], ["PAID", "Paid"]];
const costMethods = [
  ["UNASSIGNED", "Trip total only"],
  ["FOLLOW", "Split with linked travelers"],
  ["EQUAL", "Split evenly"],
  ["FIXED", "Price per person"],
  ["CUSTOM", "Enter each person’s share"],
  ["PERSONAL", "Assign to one traveler"],
  ["REFERENCE", "Reference price only"],
];

function linkText(links: Array<{ label: string; url: string }>) {
  return links.map((link) => `${link.label} | ${link.url}`).join("\n");
}

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }> }) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return <div className="planner-field">
    <label htmlFor={id}>{label}</label>
    {cloneElement(children, { id, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
    {hint && <small className="field-hint" id={`${id}-hint`}>{hint}</small>}
    {error && <small className="field-error" id={`${id}-error`}>{error}</small>}
  </div>;
}

function GroupField({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return <div className={`planner-field${error ? " has-error" : ""}`}>
    <span>{label}</span>
    {children}
    {error && <small className="field-error">{error}</small>}
  </div>;
}

function FieldInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <Input {...props} />;
}

function TravelerDays({ days, initialDayIds, disabled, locale }: {
  days: TripRecord["days"];
  initialDayIds: string[];
  locale: string;
  disabled: boolean;
}) {
  const headingId = useId();
  const thai = locale === "th";
  const [selected, setSelected] = useState(() => new Set(initialDayIds));
  const allSelected = selected.size === days.length;

  return <div className="traveler-days" role="group" aria-labelledby={headingId}>
    <div className="traveler-days-heading">
      <div>
        <h3 id={headingId}>{thai ? "วันเดินทาง" : "Trip days"}</h3>
        {days.length > 0 && <span role="status">{thai ? `เลือก ${selected.size} จาก ${days.length} วัน` : `${selected.size} of ${days.length} selected`}</span>}
      </div>
      {days.length > 1 && <Button type="button" variant="ghost" disabled={disabled}
        onClick={() => setSelected(new Set(allSelected ? [] : days.map(({ id }) => id)))}>
        {allSelected ? (thai ? "ล้างทั้งหมด" : "Clear all") : (thai ? "เลือกทุกวัน" : "Select all days")}
      </Button>}
    </div>
    {days.length ? <div className="traveler-date-grid">
      {days.map(({ id, date, title }) => {
        const value = new Date(`${date}T00:00:00Z`);
        const checkboxId = `${headingId}-${id}`;
        return <label className="traveler-date" htmlFor={checkboxId} key={id} data-selected={selected.has(id)}>
          <time dateTime={date}>
            <span>{value.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" })}</span>
            <strong>{value.toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" })}</strong>
          </time>
          <Checkbox id={checkboxId} name="dayIds" value={id} checked={selected.has(id)} disabled={disabled}
            onCheckedChange={(checked) => setSelected((current) => {
              const next = new Set(current);
              if (checked === true) next.add(id);
              else next.delete(id);
              return next;
            })} />
          {title && <span className="traveler-date-name">{title}</span>}
        </label>;
      })}
    </div> : <p className="field-hint">Add trip dates first.</p>}
  </div>;
}

function EditorSection({ title, icon: Icon, open, caption, children }: {
  title: string;
  icon: LucideIcon;
  open?: boolean;
  caption?: string;
  children: ReactNode;
}) {
  return <details className="planner-editor-section" open={open}>
    <summary>
      <Icon className="planner-section-icon" aria-hidden="true" />
      <span className="planner-section-label"><span>{title}</span>{caption && <small>{caption}</small>}</span>
      <ChevronDown className="details-chevron" aria-hidden="true" />
    </summary>
    <div className="planner-section-fields">{children}</div>
  </details>;
}

const EMPTY_FIELD_SELECT_VALUE = "__empty_field_select__";

type FieldSelectProps = {
  children: ReactNode;
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  emptyLabel?: string;
  contentClassName?: string;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

function FieldSelect({
  children,
  name,
  value,
  defaultValue,
  onValueChange,
  disabled,
  placeholder,
  emptyLabel,
  contentClassName,
  id,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: FieldSelectProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue ?? "");
  const selectedValue = value === undefined ? uncontrolledValue : value;

  function handleValueChange(nextValue: string) {
    const normalizedValue = nextValue === EMPTY_FIELD_SELECT_VALUE ? "" : nextValue;
    if (value === undefined) setUncontrolledValue(normalizedValue);
    onValueChange?.(normalizedValue);
  }

  return <>
    <Select value={selectedValue} onValueChange={handleValueChange} disabled={disabled}>
      <SelectTrigger id={id} aria-invalid={ariaInvalid} aria-describedby={ariaDescribedBy}>
        <SelectValue placeholder={emptyLabel ?? placeholder ?? "Choose an option"} />
      </SelectTrigger>
      <SelectContent className={contentClassName}>
        {emptyLabel && <SelectItem value={EMPTY_FIELD_SELECT_VALUE}>{emptyLabel}</SelectItem>}
        {children}
      </SelectContent>
    </Select>
    {name && <input type="hidden" name={name} value={selectedValue} disabled={disabled} />}
  </>;
}

function Message({ children }: { children: ReactNode }) {
  return <p className="editor-message" role="alert">{children}</p>;
}

function formHasActiveFileUpload(form: HTMLFormElement) {
  return form.querySelector<HTMLInputElement>('input[name="attachments"]')?.dataset.uploading === "true";
}

function PaymentRecords({ payments, onChange, travelers, canEdit, error }: {
  payments: PaymentDraft[];
  onChange: (payments: PaymentDraft[]) => void;
  travelers: TripRecord["travelers"];
  canEdit: boolean;
  error?: string;
}) {
  function update(index: number, values: Partial<PaymentDraft>) {
    onChange(payments.map((payment, paymentIndex) => paymentIndex === index ? { ...payment, ...values } : payment));
  }

  return <div className="money-payments-group">
    {payments.map((payment, index) => <div className="money-payment-row" key={index}>
      <div className="form-row">
        <Field label="Amount"><FieldInput type="number" min="0.01" step="0.01" value={payment.amount} onChange={(event) => update(index, { amount: event.target.value })} placeholder="0.00" disabled={!canEdit} /></Field>
        {travelers.length > 0 && <Field label="Paid by (optional)"><FieldSelect value={payment.payerId} onValueChange={(payerId) => update(index, { payerId })} emptyLabel="Choose a traveler" disabled={!canEdit}>{travelers.map((traveler) => <SelectItem key={traveler.id} value={traveler.id}>{traveler.name}</SelectItem>)}</FieldSelect></Field>}
      </div>
      <div className="form-row">
        <Field label="Payment date"><FieldInput type="date" value={payment.paidAt} onChange={(event) => update(index, { paidAt: event.target.value })} disabled={!canEdit} /></Field>
        <Field label="Note"><FieldInput value={payment.note} onChange={(event) => update(index, { note: event.target.value })} maxLength={240} placeholder="Deposit, balance, paid personally…" disabled={!canEdit} /></Field>
      </div>
      <button className="text-action remove-payment" type="button" disabled={!canEdit} onClick={() => onChange(payments.filter((_, paymentIndex) => paymentIndex !== index))}>Remove payment</button>
    </div>)}
    {error && <small className="field-error">{error}</small>}
    <button className="add-payment-record" type="button" disabled={!canEdit || payments.length >= 50} onClick={() => onChange([...payments, { amount: "", payerId: "", paidAt: "", note: "" }])}><Plus size={15} aria-hidden="true" /> Add payment</button>
  </div>;
}

export function PlannerEditor({ trip, locale, editor, selectedDayId, canEdit, onClose, onSaved }: Props) {
  const defaultCostCurrency = parseCurrency(trip.currency) ?? (locale.startsWith("th") ? "THB" : DEFAULT_TRIP_CURRENCY);
  const formId = useId();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [pending, setPending] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [extendDates, setExtendDates] = useState<string[] | null>(null);
  const [pendingBooking, setPendingBooking] = useState<Record<string, string | string[] | undefined> | null>(null);
  const [stopCategory, setStopCategory] = useState("ACTIVITY");
  const [stopIcon, setStopIcon] = useState<BookingIcon | "DEFAULT">("DEFAULT");
  const [stopDayId, setStopDayId] = useState("");
  const [stopEndDate, setStopEndDate] = useState("");
  const [stopAttendanceMode, setStopAttendanceMode] = useState("FOLLOW_DAY");
  const [stopTravelerIds, setStopTravelerIds] = useState<string[]>([]);
  const [transportMode, setTransportMode] = useState("");
  const [transportModeOther, setTransportModeOther] = useState("");
  const [splitMode, setSplitMode] = useState("EQUAL");
  const [personalTravelerId, setPersonalTravelerId] = useState("");
  const [bookingKind, setBookingKind] = useState("STAY");
  const [bookingIcon, setBookingIcon] = useState<BookingIcon>("BED_DOUBLE");
  const [costScope, setCostScope] = useState("SHARED");
  const [costStage, setCostStage] = useState("ACTUAL");
  const [costCurrency, setCostCurrency] = useState(trip.currency);
  const [costPaymentStatus, setCostPaymentStatus] = useState("UNPAID");
  const [costPayerId, setCostPayerId] = useState("");
  const costMethodId = useId();
  const [costTravelerIds, setCostTravelerIds] = useState<string[]>([]);
  const [costShares, setCostShares] = useState<Record<string, string>>({});
  const [costPayments, setCostPayments] = useState<PaymentDraft[]>([]);
  const [moneyContext, setMoneyContext] = useState("trip");
  const [followsContext, setFollowsContext] = useState(false);

  const [previousEditor, setPreviousEditor] = useState<EditorState | null>(null);
  if (previousEditor !== editor) {
    setPreviousEditor(editor);
    setMessage("");
    setFieldErrors({});
    setExtendDates(null);
    setPendingBooking(null);
    if (editor?.kind === "item") {
      setStopCategory(editor.item?.category ?? "ACTIVITY");
      setStopIcon(editor.item?.icon ?? "DEFAULT");
      const startDay = trip.days.find(({ id }) => id === (editor.item?.dayId ?? editor.dayId));
      setStopDayId(startDay?.id ?? editor.dayId);
      setStopEndDate(startDay && editor.item?.endDayOffset ? addCalendarDays(startDay.date, editor.item.endDayOffset) : "");
      setStopAttendanceMode(editor.item?.attendanceMode ?? "FOLLOW_DAY");
      setStopTravelerIds(editor.item?.travelerIds ?? []);
      setTransportMode(editor.item?.transportMode ?? "");
      setTransportModeOther(editor.item?.transportModeOther ?? "");
    }
    if (editor?.kind === "money") {
      const entry: MoneyEntryRecord | undefined = editor.entry;
      const context = entry?.itemId ? `item:${entry.itemId}`
        : entry?.bookingId ? `booking:${entry.bookingId}`
          : entry?.dayId ? `day:${entry.dayId}`
            : editor.itemId ? `item:${editor.itemId}`
              : editor.bookingId ? `booking:${editor.bookingId}`
                : editor.dayId ? `day:${editor.dayId}`
                  : "trip";
      setMoneyContext(context);
      setCostScope(entry?.scope ?? "SHARED");
      setCostStage(entry?.stage ?? (context === "trip" ? "ACTUAL" : "ESTIMATE"));
      setCostCurrency(entry?.currency ?? defaultCostCurrency);
      setSplitMode(entry?.unitPrice ? "FIXED" : entry?.splitMode ?? "UNASSIGNED");
      setPersonalTravelerId(entry?.shares[0]?.travelerId ?? "");
      setCostTravelerIds(entry?.shares.map(({ travelerId }) => travelerId) ?? []);
      setCostShares(Object.fromEntries(entry?.shares.map(({ travelerId, amount }) => [travelerId, amount]) ?? []));
      setFollowsContext(entry?.followsContext ?? false);
      setCostPayments(paymentDrafts(entry?.payments));
      setCostPaymentStatus(entry?.payments.length ? "UNPAID" : entry?.paymentStatus ?? "UNPAID");
      setCostPayerId(entry?.payments.length ? "" : entry?.payerId ?? "");
    }
    if (editor?.kind === "booking") {
      const kind = editor.booking?.kind ?? editor.bookingKind ?? "STAY";
      setBookingKind(kind);
      setBookingIcon(editor.booking?.icon ?? defaultBookingIcon(kind));
    } else {
      setBookingKind("STAY");
      setBookingIcon(defaultBookingIcon("STAY"));
    }
  }

  const costMethod = costScope === "SHARED" ? followsContext ? "FOLLOW" : splitMode : costScope;
  const preferredCurrencies = [trip.currency, ...trip.moneyEntries.map(({ currency }) => currency)];
  function changeCostMethod(method: string) {
    const singleScope = method === "PERSONAL" || method === "REFERENCE";
    setCostScope(singleScope ? method : "SHARED");
    setSplitMode(method === "FOLLOW" ? "EQUAL" : singleScope ? "UNASSIGNED" : method);
    setFollowsContext(method === "FOLLOW");
  }

  function changeBookingKind(nextKind: string) {
    if (bookingIcon === defaultBookingIcon(bookingKind as BookingKind)) {
      setBookingIcon(defaultBookingIcon(nextKind as BookingKind));
    }
    setBookingKind(nextKind);
  }

  const isDay = editor?.kind === "day";
  const thaiDay = isDay && locale === "th";
  const title = editor?.kind === "trip" ? "Trip details"
    : isDay ? (thaiDay ? "แก้ไขแผนวันนี้" : "Edit day")
      : editor?.kind === "traveler" ? (editor.traveler ? (locale === "th" ? "แก้ไขผู้ร่วมทริป" : "Edit traveler") : (locale === "th" ? "เพิ่มผู้ร่วมทริป" : "Add traveler"))
        : editor?.kind === "item" ? (editor.copy ? (locale === "th" ? "คัดลอกจุดแวะ" : "Copy stop") : editor.item ? "Edit stop" : "Add a stop")
          : editor?.kind === "booking" ? (editor.booking ? "Edit booking" : "Add booking")
            : editor?.kind === "money" ? (editor.entry ? "Edit cost" : "Add cost") : "Edit";

  const handleResult = (result: ActionResult, dayId?: string) => {
    if (result.ok) {
      setPending(false);
      onSaved(dayId);
      return true;
    }
    setPending(false);
    if (result.fieldErrors) setFieldErrors(result.fieldErrors);
    setMessage(result.error ?? "Check the details and try again.");
    return false;
  };

  async function saveEditor(run: () => Promise<ActionResult>, errorMessage: string, dayId?: string) {
    setPending(true);
    setMessage("");
    setFieldErrors({});
    try {
      handleResult(await run(), dayId);
    } catch {
      setPending(false);
      setMessage(errorMessage);
    }
  }

  async function submitTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "trip") return;
    if (formHasActiveFileUpload(event.currentTarget)) { setMessage("Wait for the file upload to finish."); return; }
    const form = new FormData(event.currentTarget);
    await saveEditor(() => updateTrip(trip.id, {
      title: String(form.get("title") ?? ""),
      location: String(form.get("location") ?? ""),
      currency: String(form.get("currency") ?? trip.currency),
      coverImageUrl: String(form.get("coverImageUrl") ?? ""),
      attachments: String(form.get("attachments") ?? "[]"),
    }), "Could not save this trip. Try again.");
  }

  async function submitDay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "day") return;
    const form = new FormData(event.currentTarget);
    const dayId = editor.dayId;
    await saveEditor(() => updateDay(trip.id, dayId, {
      title: String(form.get("title") ?? ""),
      route: String(form.get("route") ?? ""),
    }), "Could not save this day. Try again.");
  }

  async function submitTraveler(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "traveler") return;
    const form = new FormData(event.currentTarget);
    const travelerId = editor.traveler?.id;
    await saveEditor(() => saveTraveler(
      trip.id,
      String(form.get("name") ?? ""),
      String(form.get("email") ?? ""),
      form.getAll("dayIds").map(String),
      travelerId,
    ), "Could not save this traveler. Try again.");
  }

  async function submitItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "item") return;
    if (formHasActiveFileUpload(event.currentTarget)) { setMessage("Wait for the file upload to finish."); return; }
    const form = new FormData(event.currentTarget);
    const dayId = String(form.get("dayId") ?? editor.dayId);
    const stopId = editor.copy ? undefined : editor.item?.id;
    await saveEditor(() => saveItem(trip.id, {
      id: stopId,
      dayId,
      title: String(form.get("title") ?? ""),
      category: String(form.get("category") ?? "ACTIVITY"),
      icon: stopIcon,
      startTime: String(form.get("startTime") ?? ""),
      endTime: String(form.get("endTime") ?? ""),
      endDate: stopEndDate,
      startTimeZone: String(form.get("startTimeZone") ?? ""),
      endTimeZone: String(form.get("endTimeZone") ?? ""),
      location: String(form.get("location") ?? ""),
      googleMapsUrl: String(form.get("googleMapsUrl") ?? ""),
      origin: String(form.get("origin") ?? ""),
      destination: String(form.get("destination") ?? ""),
      transportMode,
      transportModeOther,
      notes: String(form.get("notes") ?? ""),
      imageUrl: String(form.get("imageUrl") ?? ""),
      attachments: String(form.get("attachments") ?? "[]"),
      transportBookingId: String(form.get("transportBookingId") ?? ""),
      attendanceMode: String(form.get("attendanceMode") ?? "FOLLOW_DAY"),
      travelerIds: form.getAll("travelerIds").map(String),
      links: String(form.get("links") ?? ""),
    }), "Could not save this stop. Try again.", dayId);
  }

  function changeStopDay(dayId: string) {
    const from = parseDateKey(trip.days.find(({ id }) => id === stopDayId)?.date);
    const to = trip.days.find(({ id }) => id === dayId);
    const end = parseDateKey(stopEndDate);
    if (from && to && end) setStopEndDate(addCalendarDays(to.date, dayOffset(from, end)));
    setStopDayId(dayId);
  }

  async function runBooking(input: Record<string, string | string[] | undefined>, confirmExtend = false) {
    if (editor?.kind !== "booking") return;
    try {
      const result = await saveBooking(trip.id, {
        id: typeof input.id === "string" ? input.id : undefined,
        kind: typeof input.kind === "string" ? input.kind : "STAY",
        icon: typeof input.icon === "string" ? input.icon : undefined,
        title: typeof input.title === "string" ? input.title : "",
        vendor: typeof input.vendor === "string" ? input.vendor : "",
        location: typeof input.location === "string" ? input.location : "",
        googleMapsUrl: typeof input.googleMapsUrl === "string" ? input.googleMapsUrl : "",
        startDate: typeof input.startDate === "string" ? input.startDate : "",
        endDate: typeof input.endDate === "string" ? input.endDate : "",
        startTime: typeof input.startTime === "string" ? input.startTime : "",
        endTime: typeof input.endTime === "string" ? input.endTime : "",
        imageUrl: typeof input.imageUrl === "string" ? input.imageUrl : "",
        attachments: typeof input.attachments === "string" ? input.attachments : "[]",
        billableDays: typeof input.billableDays === "string" ? input.billableDays : "",
        notes: typeof input.notes === "string" ? input.notes : "",
        travelerIds: Array.isArray(input.travelerIds) ? input.travelerIds : [],
        links: typeof input.links === "string" ? input.links : "",
        confirmExtend,
      });
      if (result.confirmationRequired) {
        setPending(false);
        setPendingBooking(input);
        setExtendDates(result.missingDates ?? []);
        setMessage("");
        return;
      }
      setExtendDates(null);
      setPendingBooking(null);
      handleResult(result);
    } catch {
      setPending(false);
      setExtendDates(null);
      setPendingBooking(null);
      setMessage("Could not save this booking. Try again.");
    }
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "booking") return;
    if (formHasActiveFileUpload(event.currentTarget)) { setMessage("Wait for the file upload to finish."); return; }
    const form = new FormData(event.currentTarget);
    const input: Record<string, string | string[] | undefined> = {
      id: editor.booking?.id,
      kind: String(form.get("kind") ?? editor.bookingKind ?? "STAY"),
      icon: String(form.get("icon") ?? bookingIcon),
      title: String(form.get("title") ?? ""),
      vendor: String(form.get("vendor") ?? ""),
      location: String(form.get("location") ?? ""),
      googleMapsUrl: String(form.get("googleMapsUrl") ?? ""),
      startDate: String(form.get("startDate") ?? ""),
      endDate: String(form.get("endDate") ?? ""),
      startTime: String(form.get("startTime") ?? ""),
      endTime: String(form.get("endTime") ?? ""),
      imageUrl: String(form.get("imageUrl") ?? ""),
      billableDays: String(form.get("billableDays") ?? ""),
      notes: String(form.get("notes") ?? ""),
      travelerIds: form.getAll("travelerIds").map(String),
      links: String(form.get("links") ?? ""),
      attachments: String(form.get("attachments") ?? "[]"),
    };
    setPending(true); setMessage(""); setFieldErrors({});
    await runBooking(input);
  }

  async function submitMoneyEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "money") return;
    if (formHasActiveFileUpload(event.currentTarget)) { setMessage("Wait for the file upload to finish."); return; }
    const form = new FormData(event.currentTarget);
    const contextParts = moneyContext.split(":", 2);
    const contextId = contextParts[1] ?? "";
    const selectedTravelerIds = costScope === "PERSONAL" ? [personalTravelerId].filter(Boolean)
      : costScope === "SHARED" && splitMode !== "UNASSIGNED" && !followsContext ? costTravelerIds : [];
    const shares = Object.fromEntries(selectedTravelerIds.map((id) => [id, costShares[id] || "0"]));
    setPending(true); setMessage(""); setFieldErrors({});
    try {
      handleResult(await saveMoneyEntry(trip.id, {
        id: editor.entry?.id,
        dayId: contextParts[0] === "day" ? contextId : undefined,
        bookingId: contextParts[0] === "booking" ? contextId : undefined,
        itemId: contextParts[0] === "item" ? contextId : undefined,
        title: String(form.get("title") ?? ""),
        category: String(form.get("category") ?? "OTHER"),
        amount: String(form.get("amount") ?? ""),
        unitPrice: String(form.get("unitPrice") ?? ""),
        currency: String(form.get("currency") ?? trip.currency),
        scope: costScope,
        stage: costStage,
        status: costPaymentStatus,
        splitMode,
        payerId: costPayerId || undefined,
        travelerIds: selectedTravelerIds,
        shares,
        payments: JSON.stringify(costPayments),
        followsContext,
        attachments: String(form.get("attachments") ?? "[]"),
      }));
    } catch {
      setPending(false);
      setMessage("Could not save this cost. Try again.");
    }
  }

  function confirmBookingDeletion(booking: BookingRecord) {
    setConfirmation({
      title: `Delete “${booking.title}”?`,
      description: "The booking and its day cards will be removed. Linked costs and payment records will stay in Budget for review.",
      actionLabel: "Delete booking",
      run: async () => { handleResult(await deleteBooking(trip.id, booking.id)); },
    });
  }

  const active = editor !== null;
  const isTraveler = editor?.kind === "traveler";
  const isStop = editor?.kind === "item";
  const stop = isStop ? editor.item : undefined;
  const showOvernight = Boolean(stop?.endDayOffset || stop?.startTimeZone || stop?.endTimeZone
    || fieldErrors.endDate || fieldErrors.startTimeZone || fieldErrors.endTimeZone);
  const showStopTime = showOvernight || Boolean(stop?.startTime || stop?.endTime || fieldErrors.startTime || fieldErrors.endTime);
  const contextDay = isDay ? trip.days.find(({ id }) => id === editor.dayId) : undefined;
  const dialogContext = contextDay ? new Date(`${contextDay.date}T00:00:00Z`).toLocaleDateString(locale, {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
  }) : undefined;

  const editorIcon = editor?.kind === "trip" ? <MapPinned />
    : editor?.kind === "day" ? <CalendarDays />
      : editor?.kind === "traveler" ? <Users />
        : editor?.kind === "item" ? <MapPin />
          : editor?.kind === "booking" ? (bookingKind === "RENTAL" ? <CarFront /> : bookingKind === "PASS" ? <Ticket /> : <BedDouble />)
            : editor?.kind === "money" ? <Wallet /> : null;
  const saveLabel = editor ? { trip: "Save trip", day: thaiDay ? "บันทึก" : "Save day", traveler: editor.kind === "traveler" && editor.traveler ? (locale === "th" ? "บันทึก" : "Save traveler") : (locale === "th" ? "เพิ่มผู้ร่วมทริป" : "Add traveler"), item: "Save stop", booking: "Save booking", money: "Save cost" }[editor.kind] : "Save";
  return <>
  <Dialog open={active} onOpenChange={(open) => { if (!open && !pending && !uploadingFiles) onClose(); }}>
    <AppDialog title={title} description={dialogContext} icon={editorIcon} placement={isDay || isTraveler || editor?.kind === "money" ? "center" : "editor"}
      className={cn("planner-editor", isTraveler && "traveler-editor", isStop && "stop-editor")}
      closeLabel={thaiDay ? "ปิด" : "Close editor"} closeDisabled={pending || uploadingFiles}>
      <div className="app-dialog-body">
      {!canEdit && <Message>This trip is view only.</Message>}
      {message && !extendDates && <Message>{message}</Message>}
      {extendDates && <div className="confirmation-panel">
        <strong>This booking adds {extendDates.length} day{extendDates.length === 1 ? "" : "s"} to the trip.</strong>
        <span>{extendDates.map((date) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })).join(" · ")}</span>
        <div className="confirmation-actions">
          <Button type="button" variant="outline" disabled={pending} onClick={() => { setExtendDates(null); setPendingBooking(null); }}>Review booking</Button>
          <Button type="button" disabled={pending} onClick={async () => {
            if (!pendingBooking) return;
            setPending(true);
            setMessage("");
            await runBooking(pendingBooking, true);
          }}>{pending ? "Saving…" : "Add days and save"}</Button>
        </div>
      </div>}

      <div hidden={Boolean(extendDates)} aria-disabled={!canEdit} onInvalidCapture={(event) => {
        for (let element = (event.target as HTMLElement).parentElement; element && element !== event.currentTarget; element = element.parentElement) {
          if (element instanceof HTMLDetailsElement) element.open = true;
        }
      }}>
        {editor?.kind === "trip" && <form id={formId} className="planner-form" onSubmit={submitTrip}>
          <Field label="Trip name" error={fieldErrors.title}><FieldInput name="title" required maxLength={100} defaultValue={trip.title} disabled={!canEdit} /></Field>
          <Field label="Destination"><FieldInput name="location" maxLength={120} defaultValue={trip.location ?? ""} placeholder="Kyoto, Japan" disabled={!canEdit} /></Field>
          <Field label="Default currency for new costs" error={fieldErrors.currency}><CurrencyPicker locale={locale} defaultValue={trip.currency} preferred={preferredCurrencies} disabled={!canEdit} /></Field>
          <div className="planner-editor-sections">
            <EditorSection title="Cover photo" icon={Palette} open={Boolean(fieldErrors.coverImageUrl) || undefined}>
              <GroupField label="Image URL" error={fieldErrors.coverImageUrl}><ImageUploadField key={`cover-${trip.id}-${trip.coverImageUrl ?? "empty"}`} tripId={trip.id} name="coverImageUrl" defaultValue={trip.coverImageUrl ?? ""} disabled={!canEdit} /></GroupField>
            </EditorSection>
            <EditorSection title="Trip files" icon={Paperclip} open={Boolean(fieldErrors.attachments) || undefined}>
              <FileAttachmentsField key={`trip-files-${trip.id}`} tripId={trip.id} defaultValue={trip.attachments} disabled={!canEdit} onUploadingChange={setUploadingFiles} />
              {fieldErrors.attachments && <small className="field-error" role="alert">{fieldErrors.attachments}</small>}
            </EditorSection>
          </div>
        </form>}

        {editor?.kind === "day" && <form id={formId} className="planner-form" onSubmit={submitDay}>
            <Field label={thaiDay ? "ชื่อแผนวันนี้" : "Day title"}><FieldInput name="title" maxLength={120} defaultValue={contextDay?.title ?? ""} placeholder={thaiDay ? "เดินเล่นย่านเมืองเก่า" : "Old town walk"} disabled={!canEdit} /></Field>
            <Field label={thaiDay ? "เส้นทาง" : "Route"}><FieldInput name="route" maxLength={160} defaultValue={contextDay?.route ?? ""} placeholder={thaiDay ? "นัมบะ → นารา" : "Namba → Nara"} disabled={!canEdit} /></Field>

        </form>}

        {editor?.kind === "traveler" && <form id={formId} className="planner-form" onSubmit={submitTraveler}>
          <div className="form-row traveler-contact-fields">
            <Field label="Traveler name" error={fieldErrors.name}><FieldInput name="name" required maxLength={80} defaultValue={editor.traveler?.name ?? ""} placeholder="Alex Morgan" disabled={!canEdit} /></Field>
            <Field label="Email (optional)" error={fieldErrors.email}><FieldInput name="email" type="email" maxLength={254} defaultValue={editor.traveler?.email ?? ""} placeholder="alex@example.com" disabled={!canEdit} /></Field>
          </div>
          <TravelerDays key={editor.traveler?.id ?? editor.dayId ?? "new"} days={trip.days} locale={locale}
            initialDayIds={trip.days.filter((day) => editor.traveler
              ? day.travelerIds.includes(editor.traveler.id)
              : day.id === (editor.dayId ?? selectedDayId)).map(({ id }) => id)} disabled={!canEdit || pending} />
        </form>}

        {editor?.kind === "item" && <form id={formId} className="planner-form" onSubmit={submitItem}>
          {editor.copy && <p className="field-hint">{locale === "th"
            ? "เลือกวันแล้วบันทึกเพื่อสร้างจุดแวะใหม่ รูปภาพ ไฟล์แนบ และค่าใช้จ่ายจะไม่ถูกคัดลอก"
            : "Choose a day for the copy. Photos, files, and costs stay with the original."}</p>}
          <Field label="Stop title" error={fieldErrors.title}><FieldInput name="title" required maxLength={140} defaultValue={editor.item?.title ?? ""} placeholder="Fushimi Inari Shrine" disabled={!canEdit} /></Field>
          <div className="form-row">
            <Field label="Category"><FieldSelect name="category" value={stopCategory} onValueChange={setStopCategory} disabled={!canEdit}>{itemCategories.map(([itemValue, label]) => <SelectItem key={itemValue} value={itemValue}>{label}</SelectItem>)}</FieldSelect></Field>
            <Field label={stopCategory === "TRANSPORT" ? "Departure day" : "Day"} error={fieldErrors.dayId}><FieldSelect name="dayId" value={stopDayId} onValueChange={changeStopDay} disabled={!canEdit}>{trip.days.map((day) => <SelectItem key={day.id} value={day.id}>{new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })}</SelectItem>)}</FieldSelect></Field>
          </div>
          {stopCategory === "TRANSPORT" && <>
            <Field label="Travel mode"><FieldSelect name="transportMode" value={transportMode} onValueChange={setTransportMode} emptyLabel="Choose a mode" disabled={!canEdit}>
              {transportModeGroups.map((group) => <SelectGroup key={group.label}>
                <SelectLabel>{group.label}</SelectLabel>
                {group.options.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
              </SelectGroup>)}
            </FieldSelect></Field>
            {transportMode === "OTHER" && <Field label="Name the mode"><FieldInput value={transportModeOther} onChange={(event) => setTransportModeOther(event.target.value)} maxLength={80} placeholder="Tuk-tuk, rickshaw, or another option" disabled={!canEdit} /></Field>}
            <div className="form-row">
              <Field label="From"><FieldInput name="origin" maxLength={160} defaultValue={editor.item?.origin ?? ""} placeholder="Fushimi Inari area" disabled={!canEdit} /></Field>
              <Field label="To"><FieldInput name="destination" maxLength={160} defaultValue={editor.item?.destination ?? ""} placeholder="Kyoto Station" disabled={!canEdit} /></Field>
            </div>
          </>}
          <div className="planner-editor-sections">
            <EditorSection title={locale === "th" ? "เพิ่มเวลา" : "Time"} icon={Clock}
              open={showStopTime || undefined}>
              <div className="form-row">
                <Field label={stopCategory === "TRANSPORT" ? "Departure time" : "Start time"} error={fieldErrors.startTime}><FieldInput name="startTime" type="time" defaultValue={editor.item?.startTime ?? ""} disabled={!canEdit} /></Field>
                <Field label={stopCategory === "TRANSPORT" ? "Arrival time" : "End time"} error={fieldErrors.endTime}><FieldInput name="endTime" type="time" defaultValue={editor.item?.endTime ?? ""} disabled={!canEdit} /></Field>
              </div>
              <EditorSection title="Overnight & time zones" icon={Globe2} open={showOvernight || undefined}>
                <Field label={stopCategory === "TRANSPORT" ? "Arrival date (optional)" : "End date (optional)"} error={fieldErrors.endDate}><FieldInput type="date" value={stopEndDate} onChange={(event) => setStopEndDate(event.target.value)} disabled={!canEdit} /></Field>
                <p className="field-hint">Leave the end date blank for same-day stops.</p>
                <div className="form-row">
                  <Field label={stopCategory === "TRANSPORT" ? "Departure time zone" : "Start time zone"} error={fieldErrors.startTimeZone}><TimeZoneField name="startTimeZone" defaultValue={editor.item?.startTimeZone ?? ""} disabled={!canEdit} /></Field>
                  <Field label={stopCategory === "TRANSPORT" ? "Arrival time zone" : "End time zone"} error={fieldErrors.endTimeZone}><TimeZoneField name="endTimeZone" defaultValue={editor.item?.endTimeZone ?? ""} disabled={!canEdit} /></Field>
                </div>
              </EditorSection>
            </EditorSection>
            <EditorSection title={stopCategory === "TRANSPORT" ? "Station & booking" : "Place & map"} icon={MapPin}
              open={Boolean(fieldErrors.googleMapsUrl || fieldErrors.transportBookingId) || undefined}
              caption={editor.item?.location ?? undefined}>
              <Field label={stopCategory === "TRANSPORT" ? "Station or terminal" : "Location"}><FieldInput name="location" maxLength={160} defaultValue={editor.item?.location ?? ""} placeholder={stopCategory === "TRANSPORT" ? "Station details" : "Address or meeting point"} disabled={!canEdit} /></Field>
              <Field label="Google Maps link (optional)" error={fieldErrors.googleMapsUrl}><FieldInput name="googleMapsUrl" type="url" maxLength={1000} defaultValue={editor.item?.googleMapsUrl ?? ""} placeholder="Paste a Google Maps link" disabled={!canEdit} /></Field>
              {stopCategory === "TRANSPORT" && <Field label="Use a rental or pass" error={fieldErrors.transportBookingId}>
                <FieldSelect name="transportBookingId" defaultValue={editor.item?.transportBookingId ?? ""} emptyLabel="No booking linked" disabled={!canEdit}>
                  {trip.bookings.filter((booking) => booking.kind === "RENTAL" || booking.kind === "PASS").map((booking) => (
                    <SelectItem key={booking.id} value={booking.id}>{booking.title}{booking.status === "CANCELLED" ? " (cancelled)" : ""}</SelectItem>
                  ))}
                </FieldSelect>
              </Field>}
            </EditorSection>
            <EditorSection title="Notes, photos & files" icon={Paperclip} open={Boolean(fieldErrors.imageUrl || fieldErrors.links || fieldErrors.attachments) || undefined}>
              <Field label="Notes"><textarea className="planner-textarea" name="notes" rows={3} maxLength={3000} defaultValue={editor.item?.notes ?? ""} placeholder="Add a note" disabled={!canEdit} /></Field>
              <Field label="Image URL" error={fieldErrors.imageUrl}>
                <ImageUploadField key={`stop-${editor.item?.id ?? "new"}-${editor.item?.imageUrl ?? "empty"}`} tripId={trip.id} name="imageUrl" defaultValue={editor.item?.imageUrl ?? ""} disabled={!canEdit} />
              </Field>
              <FileAttachmentsField key={`stop-files-${editor.item?.id ?? "new"}`} tripId={trip.id} defaultValue={editor.item?.attachments ?? []} disabled={!canEdit} onUploadingChange={setUploadingFiles} />
              {fieldErrors.attachments && <small className="field-error" role="alert">{fieldErrors.attachments}</small>}
              <Field label="Links" error={fieldErrors.links}><textarea className="planner-textarea" name="links" rows={2} defaultValue={linkText(editor.item?.links ?? [])} placeholder={"Tickets | https://…\nMap | https://…"} disabled={!canEdit} /></Field>
            </EditorSection>
            <EditorSection title="Travelers" icon={Users} caption={stopAttendanceMode === "SELECTED" ? `${stopTravelerIds.length} selected` : undefined}>
              <Field label="Who’s joining?"><FieldSelect name="attendanceMode" value={stopAttendanceMode} onValueChange={setStopAttendanceMode} disabled={!canEdit}>
                <SelectItem value="FOLLOW_DAY">Same as the day</SelectItem>
                <SelectItem value="SELECTED">Choose travelers</SelectItem>
              </FieldSelect></Field>
              {stopAttendanceMode === "SELECTED" && <div className="stop-attendance-list">
                {trip.travelers.map(({ id, name }) => <label className="check-row" key={id}>
                  <Checkbox name="travelerIds" value={id} checked={stopTravelerIds.includes(id)} disabled={!canEdit}
                    onCheckedChange={(checked) => setStopTravelerIds((ids) => checked === true ? [...ids, id] : ids.filter((candidate) => candidate !== id))} />
                  <span>{name}</span>
                </label>)}
                {trip.travelers.length === 0 && <p className="field-hint">Add travelers first.</p>}
                {trip.travelers.length > 1 && <Button type="button" variant="ghost" className="stop-attendance-select-all" disabled={!canEdit} onClick={() => setStopTravelerIds(trip.travelers.map(({ id }) => id))}>Select all travelers</Button>}
              </div>}
            </EditorSection>
            <EditorSection title="Icon" icon={Palette} open={Boolean(fieldErrors.icon) || undefined}>
              <Field label="Icon" error={fieldErrors.icon}><FieldSelect name="icon" contentClassName="booking-icon-menu" value={stopIcon} onValueChange={(value) => setStopIcon(value as BookingIcon | "DEFAULT")} disabled={!canEdit}>
                <SelectItem value="DEFAULT">Category default</SelectItem>
                {bookingIconGroups.map((group) => <SelectGroup key={group.label}>
                  <SelectLabel>{group.label}</SelectLabel>
                  {group.options.map(({ value, label }) => <SelectItem key={value} value={value}><span className="booking-icon-option"><BookingIconGlyph icon={value} size={16} />{label}</span></SelectItem>)}
                </SelectGroup>)}
              </FieldSelect></Field>
            </EditorSection>
          </div>
        </form>}

        {editor?.kind === "booking" && <form id={formId} className="planner-form" onSubmit={submitBooking}>
          <Field label="Booking name" error={fieldErrors.title}><FieldInput name="title" required maxLength={140} defaultValue={editor.booking?.title ?? ""} placeholder={bookingKind === "RENTAL" ? "Rental car" : bookingKind === "PASS" ? "JR Pass" : "Hotel in Osaka"} disabled={!canEdit} /></Field>
          <Field label="Type"><FieldSelect name="kind" value={bookingKind} onValueChange={changeBookingKind} disabled={!canEdit}><SelectItem value="STAY">Stay</SelectItem><SelectItem value="RENTAL">Rental</SelectItem><SelectItem value="PASS">Ticket or pass</SelectItem></FieldSelect></Field>
          <div className="form-row">
            <Field label={bookingKind === "RENTAL" ? "Pickup date" : bookingKind === "PASS" ? "Valid from" : "Check-in date"} error={fieldErrors.startDate}><FieldInput name="startDate" type="date" required defaultValue={editor.booking?.startDate ?? trip.days.find((day) => day.id === selectedDayId)?.date ?? ""} disabled={!canEdit} /></Field>
            <Field label={bookingKind === "RENTAL" ? "Return date" : bookingKind === "PASS" ? "Valid through" : "Checkout date"} error={fieldErrors.endDate}><FieldInput name="endDate" type="date" required defaultValue={editor.booking?.endDate ?? trip.days.find((day) => day.id === selectedDayId)?.date ?? ""} disabled={!canEdit} /></Field>
          </div>
          <div className="planner-editor-sections">
            {bookingKind !== "PASS" && <EditorSection title={bookingKind === "RENTAL" ? "Times & rental days" : "Check-in & checkout times"} icon={Clock}
              open={Boolean(editor.booking?.startTime || editor.booking?.endTime || editor.booking?.billableDays || fieldErrors.billableDays) || undefined}>
              <div className="form-row">
                <Field label={bookingKind === "RENTAL" ? "Pickup time" : "Check-in time"}><FieldInput name="startTime" type="time" defaultValue={editor.booking?.startTime ?? ""} disabled={!canEdit} /></Field>
                <Field label={bookingKind === "RENTAL" ? "Return time" : "Checkout time"}><FieldInput name="endTime" type="time" defaultValue={editor.booking?.endTime ?? ""} disabled={!canEdit} /></Field>
              </div>
              {bookingKind === "RENTAL" && <Field label="Rental days" error={fieldErrors.billableDays}><FieldInput name="billableDays" type="number" min="1" max="366" step="1" defaultValue={editor.booking?.billableDays ?? ""} placeholder="e.g. 3" title="Number of days on the rental agreement" disabled={!canEdit} /></Field>}
            </EditorSection>}
            <EditorSection title="Place & provider" icon={MapPin} open={Boolean(fieldErrors.googleMapsUrl) || undefined}>
              <div className="form-row">
                <Field label="Location"><FieldInput name="location" maxLength={160} defaultValue={editor.booking?.location ?? ""} placeholder="Place name or address" disabled={!canEdit} /></Field>
                <Field label="Google Maps link (optional)" error={fieldErrors.googleMapsUrl}><FieldInput name="googleMapsUrl" type="url" maxLength={1000} defaultValue={editor.booking?.googleMapsUrl ?? ""} placeholder="Paste a Google Maps link" disabled={!canEdit} /></Field>
              </div>
              <Field label="Provider"><FieldInput name="vendor" maxLength={120} defaultValue={editor.booking?.vendor ?? ""} placeholder="Hotel, airline, rental company" disabled={!canEdit} /></Field>
            </EditorSection>
            <EditorSection title="Notes, photos & files" icon={Paperclip} open={Boolean(fieldErrors.imageUrl || fieldErrors.links || fieldErrors.attachments) || undefined}>
              <Field label="Notes"><textarea className="planner-textarea" name="notes" rows={3} maxLength={3000} defaultValue={editor.booking?.notes ?? ""} disabled={!canEdit} /></Field>
              <GroupField label="Image" error={fieldErrors.imageUrl}><ImageUploadField key={`booking-${editor.booking?.id ?? "new"}-${editor.booking?.imageUrl ?? "empty"}`} tripId={trip.id} name="imageUrl" defaultValue={editor.booking?.imageUrl ?? ""} disabled={!canEdit} /></GroupField>
              <FileAttachmentsField key={`booking-files-${editor.booking?.id ?? "new"}`} tripId={trip.id} defaultValue={editor.booking?.attachments ?? []} disabled={!canEdit} onUploadingChange={setUploadingFiles} />
              {fieldErrors.attachments && <small className="field-error" role="alert">{fieldErrors.attachments}</small>}
              <Field label="Confirmation and document links" error={fieldErrors.links}><textarea className="planner-textarea" name="links" rows={3} defaultValue={linkText(editor.booking?.links ?? [])} placeholder={"Confirmation | https://…\nDocument | https://…"} disabled={!canEdit} /></Field>
            </EditorSection>
            {trip.travelers.length > 0 && <EditorSection title={locale === "th" ? "ผู้ร่วมทริป" : "Travelers"} icon={Users}>
              <div className="editor-check-list">
                {trip.travelers.map((traveler) => <label className="check-row" key={traveler.id}>
                  <input type="checkbox" name="travelerIds" value={traveler.id} defaultChecked={editor.booking?.travelerIds.includes(traveler.id) ?? false} disabled={!canEdit} />
                  <span>{traveler.name}</span>
                </label>)}
                {canEdit && trip.travelers.length > 1 && <Button variant="ghost" className="text-action" type="button" onClick={(event) => event.currentTarget.closest("form")?.querySelectorAll<HTMLInputElement>('input[name="travelerIds"]').forEach((input) => { input.checked = true; })}>{locale === "th" ? "เลือกทุกคน" : "Select all travelers"}</Button>}
              </div>
            </EditorSection>}
            <EditorSection title="Icon" icon={Palette}>
              <Field label="Icon"><FieldSelect name="icon" contentClassName="booking-icon-menu" value={bookingIcon} onValueChange={(value) => setBookingIcon(value as BookingIcon)} disabled={!canEdit}>
                {bookingIconGroups.map((group) => <SelectGroup key={group.label}>
                  <SelectLabel>{group.label}</SelectLabel>
                  {group.options.map(({ value, label }) => <SelectItem key={value} value={value}><span className="booking-icon-option"><BookingIconGlyph icon={value} size={16} />{label}</span></SelectItem>)}
                </SelectGroup>)}
              </FieldSelect></Field>
            </EditorSection>
          </div>
          {editor.booking && canEdit && <Button variant="ghost" className="delete-booking-button" type="button" disabled={pending} onClick={() => editor.booking && confirmBookingDeletion(editor.booking)}><Trash2 aria-hidden="true" />Delete booking</Button>}
        </form>}

        {editor?.kind === "money" && <form id={formId} className="planner-form cost-form" onSubmit={submitMoneyEntry}>
          <Field label="Cost name" error={fieldErrors.title}><FieldInput name="title" required maxLength={140} defaultValue={editor.entry?.title ?? ""} placeholder="Hotel room, dinner, child pass…" disabled={!canEdit} /></Field>
          <div className="cost-price-fields">
            <div hidden={costMethod === "FIXED"}>
              <Field label="Total amount" error={fieldErrors.amount}><FieldInput name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required defaultValue={editor.entry?.amount ?? ""} placeholder="0.00" disabled={!canEdit || costMethod === "FIXED"} /></Field>
            </div>
            <div hidden={costMethod !== "FIXED"}>
              <Field label="Amount per person" error={fieldErrors.unitPrice ?? fieldErrors.amount}><FieldInput name="unitPrice" type="number" inputMode="decimal" min="0.01" step="0.01" required defaultValue={editor.entry?.unitPrice ?? ""} placeholder="0.00" disabled={!canEdit || costMethod !== "FIXED"} /></Field>
            </div>
            <Field label="Currency" error={fieldErrors.currency}><CurrencyPicker compact defaultValue={editor.entry?.currency ?? defaultCostCurrency} locale={locale} preferred={preferredCurrencies} onChange={setCostCurrency} disabled={!canEdit} /></Field>
          </div>
          {editor.entry && costCurrency !== editor.entry.currency && (editor.entry.payments.length > 0 || editor.entry.shares.length > 0 || editor.entry.paymentStatus !== "UNPAID") &&
            <p className="field-hint">Amounts below will use {costCurrency}.</p>}
          <div className="planner-field">
            <label htmlFor={costMethodId}>Split method</label>
            <Select value={costMethod} onValueChange={changeCostMethod} disabled={!canEdit || pending}>
              <SelectTrigger id={costMethodId}><SelectValue /></SelectTrigger>
              <SelectContent>
                {costMethods.filter(([method]) => method !== "FOLLOW" || moneyContext !== "trip").map(([method, label]) =>
                  <SelectItem key={method} value={method}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
            {costMethod === "FOLLOW" && <p className="field-hint">Updates with linked travelers.</p>}
          </div>
          {costScope === "PERSONAL" && <div className="planner-field">
            <label htmlFor={`${costMethodId}-person`}>Traveler</label>
            <Select value={personalTravelerId} onValueChange={setPersonalTravelerId} disabled={!canEdit}>
              <SelectTrigger id={`${costMethodId}-person`}><SelectValue placeholder="Choose a traveler" /></SelectTrigger>
              <SelectContent>{trip.travelers.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent>
            </Select>
          </div>}
          {["EQUAL", "FIXED", "CUSTOM"].includes(costMethod) && <fieldset className="editor-check-list">
            <legend className="text-sm font-medium">Travelers</legend>
            {trip.travelers.map(({ id, name }) => <div className="cost-share-check" key={id}>
              <label className="check-row">
                <Checkbox checked={costTravelerIds.includes(id)} disabled={!canEdit} onCheckedChange={(checked) =>
                  setCostTravelerIds((ids) => checked === true ? [...ids, id] : ids.filter((candidate) => candidate !== id))} />
                <span>{name}</span>
              </label>
              {costMethod === "CUSTOM" && <input className="share-input" type="number" min="0" step="0.01" value={costShares[id] ?? ""}
                onChange={(event) => setCostShares({ ...costShares, [id]: event.target.value })}
                placeholder="0.00" aria-label={`${name}’s share`} disabled={!canEdit || !costTravelerIds.includes(id)} />}
            </div>)}
            {!trip.travelers.length && <p className="field-hint">Add travelers or choose Trip total.</p>}
            {trip.travelers.length > 1 && <Button type="button" variant="ghost" disabled={!canEdit} onClick={() =>
              setCostTravelerIds(costTravelerIds.length === trip.travelers.length ? [] : trip.travelers.map(({ id }) => id))
            }>{costTravelerIds.length === trip.travelers.length ? "Clear selection" : "Select all"}</Button>}
          </fieldset>}
          {fieldErrors.shares && <small className="field-error" role="alert">{fieldErrors.shares}</small>}
          <div className="planner-editor-sections">
            <EditorSection title="Cost details" icon={Link2} open={Boolean(fieldErrors.context) || undefined}
              caption={costStage === "ESTIMATE" ? "Estimate" : undefined}>
              <label className="check-row cost-estimate-field">
                <Checkbox checked={costStage === "ESTIMATE"} disabled={!canEdit} onCheckedChange={(checked) => setCostStage(checked === true ? "ESTIMATE" : "ACTUAL")} />
                <span>This is an estimate</span>
              </label>
              <div className="form-row">
                <Field label="Category"><FieldSelect name="category" defaultValue={editor.entry?.category ?? "OTHER"} disabled={!canEdit}>{moneyCategories.map(([itemValue, label]) => <SelectItem key={itemValue} value={itemValue}>{label}</SelectItem>)}</FieldSelect></Field>
                <Field label="Connected to" error={fieldErrors.context}><FieldSelect value={moneyContext} onValueChange={(nextContext) => { setMoneyContext(nextContext); if (nextContext === "trip" && followsContext) changeCostMethod("UNASSIGNED"); }} disabled={!canEdit}>
                  <SelectItem value="trip">Trip-wide cost</SelectItem>
                  {trip.days.length > 0 && <SelectGroup><SelectLabel>Days</SelectLabel>{trip.days.map((day) => <SelectItem key={day.id} value={`day:${day.id}`}>{new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}{day.title ? ` · ${day.title}` : ""}</SelectItem>)}</SelectGroup>}
                  {trip.bookings.length > 0 && <SelectGroup><SelectLabel>Bookings</SelectLabel>{trip.bookings.map((booking) => <SelectItem key={booking.id} value={`booking:${booking.id}`}>{booking.title}</SelectItem>)}</SelectGroup>}
                  {trip.days.flatMap((day) => day.items).length > 0 && <SelectGroup><SelectLabel>Stops</SelectLabel>{trip.days.flatMap((day) => day.items).map((item) => <SelectItem key={item.id} value={`item:${item.id}`}>{item.title}</SelectItem>)}</SelectGroup>}
                </FieldSelect></Field>
              </div>
            </EditorSection>
            {costStage === "ACTUAL" && <EditorSection title="Payments" icon={Wallet} open={Boolean(fieldErrors.payments) || undefined}
              caption={costPayments.length ? String(costPayments.length) : paymentOptions.find(([status]) => status === costPaymentStatus)?.[1]}>
              {costPayments.length === 0 && <div className="form-row">
                <Field label="Payment status"><FieldSelect value={costPaymentStatus} onValueChange={setCostPaymentStatus} disabled={!canEdit}>{paymentOptions.map(([itemValue, label]) => <SelectItem key={itemValue} value={itemValue}>{label}</SelectItem>)}</FieldSelect></Field>
                {trip.travelers.length > 0 && <Field label="Paid by (optional)"><FieldSelect value={costPayerId} onValueChange={setCostPayerId} emptyLabel="Choose a traveler" disabled={!canEdit}>{trip.travelers.map((traveler) => <SelectItem key={traveler.id} value={traveler.id}>{traveler.name}</SelectItem>)}</FieldSelect></Field>}
              </div>}
              <PaymentRecords payments={costPayments} onChange={setCostPayments} travelers={trip.travelers} canEdit={canEdit} error={fieldErrors.payments} />
            </EditorSection>}
            <EditorSection title="Receipts & files" icon={Paperclip} open={Boolean(fieldErrors.attachments) || undefined}>
              <FileAttachmentsField key={`cost-files-${editor.entry?.id ?? "new"}`} tripId={trip.id} defaultValue={editor.entry?.attachments ?? []} disabled={!canEdit} onUploadingChange={setUploadingFiles} />
              {fieldErrors.attachments && <small className="field-error" role="alert">{fieldErrors.attachments}</small>}
            </EditorSection>
          </div>
        </form>}
      </div>
      </div>
      {!extendDates && (
        <div className="app-dialog-footer">
          <DialogClose asChild><Button type="button" variant="ghost" disabled={pending || uploadingFiles}>{thaiDay ? "ยกเลิก" : "Cancel"}</Button></DialogClose>
          <Button type="submit" form={formId} disabled={pending || uploadingFiles || !canEdit}>{pending ? (thaiDay ? "กำลังบันทึก…" : "Saving…") : uploadingFiles ? "Uploading…" : saveLabel}</Button>
        </div>
      )}
    </AppDialog>
  </Dialog>
  <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
  </>;
}
