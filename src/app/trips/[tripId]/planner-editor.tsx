"use client";

import { getMessages, translate } from "@/lib/messages";
import { cloneElement, useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactElement, type ReactNode } from "react";
import { BedDouble, CalendarDays, CarFront, ChevronDown, Clock, ExternalLink, Globe2, Link2, MapPin, MapPinned, Palette, Paperclip, Plus, Ticket, Trash2, Users, Wallet, X, type LucideIcon } from "lucide-react";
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
import { ResourceUrlsField } from "@/components/resource-urls-field";
import { CurrencyPicker } from "@/components/currency-picker";
import { DEFAULT_TRIP_CURRENCY, parseCurrency } from "@/lib/currency";
import { bookingIconGroups, defaultBookingIcon, type BookingIcon, type BookingKind } from "@/lib/booking-icons";
import { addCalendarDays, dayOffset, parseDateKey } from "@/lib/trip-dates";
import { estimatedRentalDays } from "@/lib/rental-booking";
import { googleMapsSearchUrl, normalizeGoogleMapsUrl } from "@/lib/google-maps";
import { estimateDriveArrival, estimateDriveDeparture, googleMapsDrivingDirectionsUrl } from "@/lib/drive-planning";
import { cn } from "@/lib/utils";
import { localizeUserMessage } from "@/lib/localize-message";
import { isPrivateTripImageUrl } from "@/lib/resource-urls";
import { useToast } from "@/components/ui/toast";
import { saveTraveler, deleteBooking, saveBooking, saveItem, saveMoneyEntry, updateDay, updateTrip } from "./actions";
import { transportModeGroups } from "./transport-modes";
import { TimeZoneField } from "./time-zone-field";
import { ClearableDateTimeInput } from "@/components/clearable-date-time-input";
import type { ActionResult, BookingRecord, EditorState, MoneyPaymentRecord, MoneyEntryRecord, TripRecord } from "./types";

type Props = {
  trip: TripRecord;
  locale: string;
  editor: EditorState | null;
  selectedDayId: string | null;
  canEdit: boolean;
  onClose: () => void;
  onSaved: (dayId?: string, addAnother?: boolean) => void;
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

const itemCategoryValues = ["ACTIVITY", "ATTRACTION", "FOOD", "TRANSPORT", "NOTE", "OTHER"] as const;
const moneyCategoryValues = ["LODGING", "TRANSPORT", "FOOD", "ACTIVITIES", "OTHER"] as const;
const paymentStatusValues = ["UNPAID", "PARTIAL", "PAID"] as const;
const costMethodValues = ["UNASSIGNED", "FOLLOW", "EQUAL", "FIXED", "CUSTOM", "PERSONAL", "REFERENCE"] as const;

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
        <h3 id={headingId}>{translate(thai, "plannerEditor", "tripDays")}</h3>
        {days.length > 0 && <span role="status">{translate(thai, "plannerEditor", "selectedsizeOfDayslengthSelected", { "selectedSize": selected.size, "daysLength": days.length })}</span>}
      </div>
      {days.length > 1 && <Button type="button" variant="ghost" disabled={disabled}
        onClick={() => setSelected(new Set(allSelected ? [] : days.map(({ id }) => id)))}>
        {allSelected ? (translate(thai, "plannerEditor", "clearAll")) : (translate(thai, "plannerEditor", "selectAllDays"))}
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
    </div> : <p className="field-hint">{translate(thai, "plannerEditor", "addTripDatesFirst")}</p>}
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
  locale?: string;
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
  locale,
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
    <div className={emptyLabel ? "select-clear-control" : undefined}>
      <Select value={selectedValue} onValueChange={handleValueChange} disabled={disabled}>
        <SelectTrigger id={id} aria-invalid={ariaInvalid} aria-describedby={ariaDescribedBy}>
          <SelectValue placeholder={emptyLabel ?? placeholder ?? (translate(locale === "th", "plannerEditor", "chooseAnOption"))} />
        </SelectTrigger>
        <SelectContent className={contentClassName}>
          {emptyLabel && <SelectItem value={EMPTY_FIELD_SELECT_VALUE}>{emptyLabel}</SelectItem>}
          {children}
        </SelectContent>
      </Select>
      {emptyLabel && selectedValue && !disabled && <Button type="button" variant="ghost" size="icon" className="clearable-field-button" aria-label={translate(locale === "th", "plannerEditor", "clearSelection")} title={translate(locale === "th", "plannerEditor", "clearSelection")} onClick={() => handleValueChange(EMPTY_FIELD_SELECT_VALUE)}><X aria-hidden="true" /></Button>}
    </div>
    {name && <input type="hidden" name={name} value={selectedValue} disabled={disabled} />}
  </>;
}

function RentalPlaceField({ name, label, value, onChange, places, locale, disabled, error }: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  places: string[];
  locale: string;
  disabled: boolean;
  error?: string;
}) {
  const selectedIndex = places.indexOf(value);
  const tripPlaceLabel = translate(locale, "plannerEditor", "chooseRentalPlace");
  return <>
    <Field label={label} error={error}>
      <FieldInput name={name} maxLength={160} value={value} onChange={(event) => onChange(event.target.value)}
        placeholder={translate(locale, "plannerEditor", "placeNameOrAddress")} disabled={disabled} />
    </Field>
    {places.length > 0 && !disabled && <Field label={tripPlaceLabel}>
      <FieldSelect locale={locale} value={selectedIndex < 0 ? "" : String(selectedIndex)}
        onValueChange={(choice) => {
          const place = places[Number.parseInt(choice, 10)];
          if (place !== undefined) onChange(place);
        }}>
        {places.map((place, index) => <SelectItem value={String(index)} key={place}>{place}</SelectItem>)}
      </FieldSelect>
    </Field>}
  </>;
}

function RentalMapInput({ location, locale, value, ...props }: InputHTMLAttributes<HTMLInputElement> & {
  location: string;
  locale: string;
  value: string;
}) {
  const href = value.trim() ? normalizeGoogleMapsUrl(value) : location.trim() ? googleMapsSearchUrl(location) : null;
  const openLabel = translate(locale, "mapLink", "openGoogleMaps");
  return <div className="rental-map-input">
    <FieldInput {...props} value={value} type="url" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false}
      maxLength={1000} placeholder={translate(locale, "plannerEditor", "pasteAGoogleMapsLink")} />
    {href && <Button asChild variant="outline" size="icon">
      <a href={href} target="_blank" rel="noreferrer" aria-label={openLabel} title={openLabel}><ExternalLink aria-hidden="true" /></a>
    </Button>}
  </div>;
}

function Message({ children }: { children: ReactNode }) {
  return <p className="editor-message" role="alert">{children}</p>;
}

function formHasActiveFileUpload(form: HTMLFormElement) {
  return form.querySelector<HTMLInputElement>('input[name="attachments"]')?.dataset.uploading === "true";
}

function PaymentRecords({ payments, onChange, travelers, canEdit, error, locale }: {
  payments: PaymentDraft[];
  onChange: (payments: PaymentDraft[]) => void;
  travelers: TripRecord["travelers"];
  canEdit: boolean;
  error?: string;
  locale: string;
}) {
  const thai = locale === "th";
  function update(index: number, values: Partial<PaymentDraft>) {
    onChange(payments.map((payment, paymentIndex) => paymentIndex === index ? { ...payment, ...values } : payment));
  }

  return <div className="money-payments-group">
    {payments.map((payment, index) => <div className="money-payment-row" key={index}>
      <div className="form-row">
        <Field label={translate(thai, "plannerEditor", "amount")}><FieldInput type="number" min="0.01" step="0.01" value={payment.amount} onChange={(event) => update(index, { amount: event.target.value })} placeholder="0.00" disabled={!canEdit} /></Field>
        {travelers.length > 0 && <Field label={translate(thai, "plannerEditor", "paidByOptional")}><FieldSelect locale={locale} value={payment.payerId} onValueChange={(payerId) => update(index, { payerId })} emptyLabel={translate(thai, "plannerEditor", "chooseATraveler")} disabled={!canEdit}>{travelers.map((traveler) => <SelectItem key={traveler.id} value={traveler.id}>{traveler.name}</SelectItem>)}</FieldSelect></Field>}
      </div>
      <div className="form-row">
        <Field label={translate(thai, "plannerEditor", "paymentDate")}><ClearableDateTimeInput type="date" value={payment.paidAt} onValueChange={(paidAt) => update(index, { paidAt })} locale={locale} disabled={!canEdit} /></Field>
        <Field label={translate(thai, "plannerEditor", "note")}><FieldInput value={payment.note} onChange={(event) => update(index, { note: event.target.value })} maxLength={240} placeholder={translate(thai, "plannerEditor", "depositBalancePaidPersonally")} disabled={!canEdit} /></Field>
      </div>
      <button className="text-action remove-payment" type="button" disabled={!canEdit} onClick={() => onChange(payments.filter((_, paymentIndex) => paymentIndex !== index))}>{translate(thai, "plannerEditor", "removePayment")}</button>
    </div>)}
    {error && <small className="field-error">{error}</small>}
    <button className="add-payment-record" type="button" disabled={!canEdit || payments.length >= 50} onClick={() => onChange([...payments, { amount: "", payerId: "", paidAt: "", note: "" }])}><Plus size={15} aria-hidden="true" /> {translate(thai, "plannerEditor", "addPayment")}</button>
  </div>;
}

export function PlannerEditor({ trip, locale, editor, selectedDayId, canEdit, onClose, onSaved }: Props) {
  const thai = locale === "th";
  const optionLabels = getMessages(locale).copy.plannerOptions;
  const paymentOptions: Readonly<Record<string, string>> = optionLabels.paymentOptions;
  const defaultCostCurrency = parseCurrency(trip.currency) ?? (locale.startsWith("th") ? "THB" : DEFAULT_TRIP_CURRENCY);
  const formId = useId();
  const stopForm = useRef<HTMLFormElement>(null);
  const [stopFormVersion, setStopFormVersion] = useState(0);
  const canAddAnother = canEdit && editor?.kind === "item" && !editor.item
    && !editor.copy && !editor.insertAfterRef && editor.draft?.category !== "TRANSPORT";

  useEffect(() => {
    if (!stopFormVersion) return;
    const form = stopForm.current;
    form?.closest(".app-dialog-body")?.scrollTo({ top: 0 });
    form?.querySelector<HTMLInputElement>('input[name="title"]')?.focus({ preventScroll: true });
  }, [stopFormVersion]);

  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [pending, setPending] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const toast = useToast();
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
  const [driveDurationMinutes, setDriveDurationMinutes] = useState("");
  const [driveDistanceKm, setDriveDistanceKm] = useState("");
  const [driveBufferMinutes, setDriveBufferMinutes] = useState("");
  const [stopOrigin, setStopOrigin] = useState("");
  const [stopDestination, setStopDestination] = useState("");
  const [stopOriginGoogleMapsUrl, setStopOriginGoogleMapsUrl] = useState("");
  const [stopDestinationGoogleMapsUrl, setStopDestinationGoogleMapsUrl] = useState("");
  const [stopStartTime, setStopStartTime] = useState("");
  const [stopEndTime, setStopEndTime] = useState("");
  const [splitMode, setSplitMode] = useState("EQUAL");
  const [personalTravelerId, setPersonalTravelerId] = useState("");
  const [bookingKind, setBookingKind] = useState("STAY");
  const [bookingDates, setBookingDates] = useState({ start: "", end: "" });
  const [bookingTimes, setBookingTimes] = useState({ start: "", end: "" });
  const [bookingLocation, setBookingLocation] = useState("");
  const [returnLocation, setReturnLocation] = useState("");
  const [pickupMapsUrl, setPickupMapsUrl] = useState("");
  const [returnMapsUrl, setReturnMapsUrl] = useState("");
  const [sameReturnLocation, setSameReturnLocation] = useState(true);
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
    setFieldErrors({});
    setExtendDates(null);
    setPendingBooking(null);
    if (editor?.kind === "item") {
      const initialStop = editor.item ?? editor.draft;
      setStopCategory(initialStop?.category ?? "ACTIVITY");
      setStopIcon(editor.item?.icon ?? "DEFAULT");
      const startDay = trip.days.find(({ id }) => id === (editor.item?.dayId ?? editor.dayId));
      setStopDayId(startDay?.id ?? editor.dayId);
      setStopEndDate(startDay && editor.item?.endDayOffset ? addCalendarDays(startDay.date, editor.item.endDayOffset) : "");
      setStopAttendanceMode(editor.item?.attendanceMode ?? "FOLLOW_DAY");
      setStopTravelerIds(editor.item?.travelerIds ?? []);
      setTransportMode(initialStop?.transportMode ?? "");
      setTransportModeOther(initialStop?.transportModeOther ?? "");
      setDriveDurationMinutes(initialStop?.driveDurationMinutes?.toString() ?? "");
      setDriveDistanceKm(initialStop?.driveDistanceKm?.toString() ?? "");
      setDriveBufferMinutes(initialStop?.driveBufferMinutes?.toString() ?? "");
      setStopOrigin(initialStop?.origin ?? "");
      setStopDestination(initialStop?.destination ?? "");
      setStopOriginGoogleMapsUrl(initialStop?.originGoogleMapsUrl ?? "");
      setStopDestinationGoogleMapsUrl(initialStop?.destinationGoogleMapsUrl ?? "");
      setStopStartTime(initialStop?.startTime ?? "");
      setStopEndTime(initialStop?.endTime ?? "");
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
      const selectedDate = trip.days.find(({ id }) => id === selectedDayId)?.date ?? "";
      setBookingDates({ start: editor.booking?.startDate ?? selectedDate, end: editor.booking?.endDate ?? selectedDate });
      setBookingTimes({ start: editor.booking?.startTime ?? "", end: editor.booking?.endTime ?? "" });
      setBookingLocation(editor.booking?.location ?? "");
      setReturnLocation(editor.booking?.returnLocation ?? "");
      setPickupMapsUrl(editor.booking?.googleMapsUrl ?? "");
      setReturnMapsUrl(editor.booking?.returnGoogleMapsUrl ?? "");
      setSameReturnLocation(!editor.booking?.returnLocation && !editor.booking?.returnGoogleMapsUrl);
      setBookingKind(kind);
      setBookingIcon(editor.booking?.icon ?? defaultBookingIcon(kind));
    } else {
      setBookingKind("STAY");
      setBookingIcon(defaultBookingIcon("STAY"));
    }
  }

  const isRoomCost = editor?.kind === "money" && Boolean(editor.entry && trip.bookings.some((booking) =>
    booking.rooms?.some(({ costId }) => costId === editor.entry?.id)));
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

  function changeBookingStart(start: string) {
    setBookingDates((current) => {
      if (bookingKind !== "RENTAL" || !parseDateKey(start)) return { ...current, start };
      const previousStart = parseDateKey(current.start);
      const previousEnd = parseDateKey(current.end);
      const span = previousStart && previousEnd ? Math.max(0, dayOffset(previousStart, previousEnd)) : 0;
      const shiftedEnd = addCalendarDays(start, span);
      return { start, end: parseDateKey(shiftedEnd) ? shiftedEnd : start };
    });
  }

  const rental = editor?.kind === "booking" && bookingKind === "RENTAL";
  const isDay = editor?.kind === "day";
  const isDrivingStop = editor?.kind === "item" && stopCategory === "TRANSPORT" && transportMode === "CAR";
  const title = editor?.kind === "trip" ? translate(locale, "plannerEditor", "tripDetails")
      : isDay ? translate(locale, "plannerEditor", "editDay")
      : editor?.kind === "traveler" ? (editor.traveler ? translate(locale, "plannerEditor", "editTraveler") : translate(locale, "plannerEditor", "addTraveler"))
        : editor?.kind === "item" ? (editor.copy ? translate(locale, "plannerEditor", "copyStop") : editor.item ? translate(locale, "plannerEditor", isDrivingStop ? "editDrive" : "editStop") : editor.draft?.category === "TRANSPORT" ? translate(locale, "plannerClient", "addTravel") : translate(locale, "plannerEditor", "addAStop"))
          : editor?.kind === "booking" ? translate(locale, "plannerEditor", rental ? editor.booking ? "editRental" : "addRental" : editor.booking ? "editBooking" : "addBooking")
            : editor?.kind === "money" ? (editor.entry ? translate(locale, "plannerEditor", "editCost") : translate(locale, "plannerEditor", "addCost")) : translate(locale, "plannerEditor", "edit");

  const handleResult = (result: ActionResult, dayId?: string, addAnother = false) => {
    if (result.ok) {
      setPending(false);
      const successKey = editor?.kind === "trip" ? "tripSaved"
        : editor?.kind === "day" ? "daySaved"
          : editor?.kind === "traveler" ? "travelerSaved"
          : editor?.kind === "item" ? (stopCategory === "TRANSPORT" ? "travelSaved" : "stopSaved")
              : editor?.kind === "booking" ? "bookingSaved" : "costSaved";
      toast({ kind: "success", message: translate(locale, "plannerEditor", successKey) });
      if (addAnother) setStopFormVersion((version) => version + 1);
      onSaved(dayId, addAnother);
      return true;
    }
    setPending(false);
    const fieldErrors = Object.fromEntries(Object.entries(result.fieldErrors ?? {}).map(([key, value]) => [key, localizeUserMessage(value, locale)])) as Record<string, string>;
    setFieldErrors(fieldErrors);
    if (!Object.keys(fieldErrors).length) toast({ kind: "error", message: localizeUserMessage(result.error, locale, translate(locale, "plannerEditor", "checkTheDetailsAndTryAgain")) ?? translate(locale, "plannerEditor", "checkTheDetailsAndTryAgain") });
    return false;
  };

  async function saveEditor(run: () => Promise<ActionResult>, errorMessage: string, dayId?: string, addAnother = false) {
    setPending(true);
    setFieldErrors({});
    try {
      handleResult(await run(), dayId, addAnother);
    } catch {
      setPending(false);
      toast({ kind: "error", message: errorMessage });
    }
  }

  async function submitTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "trip") return;
    if (formHasActiveFileUpload(event.currentTarget)) { toast({ kind: "error", message: translate(locale, "plannerEditor", "waitForTheFileUploadToFinish") }); return; }
    const form = new FormData(event.currentTarget);
    await saveEditor(() => updateTrip(trip.id, {
      title: String(form.get("title") ?? ""),
      location: String(form.get("location") ?? ""),
      currency: String(form.get("currency") ?? trip.currency),
      coverImageUrl: String(form.get("coverImageUrl") ?? ""),
      attachments: String(form.get("attachments") ?? "[]"),
    }), translate(locale, "plannerEditor", "couldNotSaveThisTripTryAgain"));
  }

  async function submitDay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "day") return;
    const form = new FormData(event.currentTarget);
    const dayId = editor.dayId;
    await saveEditor(() => updateDay(trip.id, dayId, {
      title: String(form.get("title") ?? ""),
      route: String(form.get("route") ?? ""),
    }), translate(locale, "plannerEditor", "couldNotSaveThisDayTryAgain"));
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
    ), translate(locale, "plannerEditor", "couldNotSaveThisTravelerTryAgain"));
  }

  async function submitItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "item" || pending || !canEdit) return;
    if (formHasActiveFileUpload(event.currentTarget)) { toast({ kind: "error", message: translate(locale, "plannerEditor", "waitForTheFileUploadToFinish") }); return; }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const addAnother = canAddAnother && submitter?.getAttribute("value") === "add-another";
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
      originGoogleMapsUrl: String(form.get("originGoogleMapsUrl") ?? ""),
      destinationGoogleMapsUrl: String(form.get("destinationGoogleMapsUrl") ?? ""),
      transportMode,
      transportModeOther,
      driveDurationMinutes,
      driveDistanceKm,
      driveBufferMinutes,
      insertAfterRef: editor.insertAfterRef,
      notes: String(form.get("notes") ?? ""),
      imageUrl: String(form.get("imageUrl") ?? ""),
      attachments: String(form.get("attachments") ?? "[]"),
      transportBookingId: String(form.get("transportBookingId") ?? ""),
      attendanceMode: String(form.get("attendanceMode") ?? "FOLLOW_DAY"),
      travelerIds: form.getAll("travelerIds").map(String),
      links: String(form.get("links") ?? ""),
    }), translate(locale, "plannerEditor", "couldNotSaveThisStopTryAgain"), dayId, addAnother);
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
        returnLocation: typeof input.returnLocation === "string" ? input.returnLocation : "",
        returnGoogleMapsUrl: typeof input.returnGoogleMapsUrl === "string" ? input.returnGoogleMapsUrl : "",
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
        return;
      }
      setExtendDates(null);
      setPendingBooking(null);
      handleResult(result);
    } catch {
      setPending(false);
      setExtendDates(null);
      setPendingBooking(null);
      toast({ kind: "error", message: translate(locale, "plannerEditor", "couldNotSaveThisBookingTryAgain") });
    }
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "booking") return;
    if (formHasActiveFileUpload(event.currentTarget)) { toast({ kind: "error", message: translate(locale, "plannerEditor", "waitForTheFileUploadToFinish") }); return; }
    const form = new FormData(event.currentTarget);
    if (bookingKind === "RENTAL" && !sameReturnLocation && !returnLocation.trim() && !String(form.get("returnGoogleMapsUrl") ?? "").trim()) {
      setFieldErrors({ returnLocation: translate(locale, "plannerEditor", "chooseReturnPlace") });
      return;
    }
    const input: Record<string, string | string[] | undefined> = {
      id: editor.booking?.id,
      kind: String(form.get("kind") ?? editor.bookingKind ?? "STAY"),
      icon: String(form.get("icon") ?? bookingIcon),
      title: String(form.get("title") ?? ""),
      vendor: String(form.get("vendor") ?? ""),
      location: String(form.get("location") ?? ""),
      googleMapsUrl: String(form.get("googleMapsUrl") ?? ""),
      returnLocation: String(form.get("returnLocation") ?? ""),
      returnGoogleMapsUrl: String(form.get("returnGoogleMapsUrl") ?? ""),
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
    setPending(true); setFieldErrors({});
    await runBooking(input);
  }

  async function submitMoneyEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor?.kind !== "money") return;
    if (formHasActiveFileUpload(event.currentTarget)) { toast({ kind: "error", message: translate(locale, "plannerEditor", "waitForTheFileUploadToFinish") }); return; }
    const form = new FormData(event.currentTarget);
    const contextParts = moneyContext.split(":", 2);
    const contextId = contextParts[1] ?? "";
    const selectedTravelerIds = costScope === "PERSONAL" ? [personalTravelerId].filter(Boolean)
      : costScope === "SHARED" && splitMode !== "UNASSIGNED" && !followsContext ? costTravelerIds : [];
    const shares = Object.fromEntries(selectedTravelerIds.map((id) => [id, costShares[id] || "0"]));
    setPending(true); setFieldErrors({});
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
      toast({ kind: "error", message: translate(locale, "plannerEditor", "couldNotSaveThisCostTryAgain") });
    }
  }

  function confirmBookingDeletion(booking: BookingRecord) {
    setConfirmation({
      title: translate(locale, "plannerEditor", "deleteBookingConfirm", { title: booking.title }),
      description: translate(locale, "plannerEditor", "theBookingAndItsDayCardsWillBeRemovedLinkedCostsAndPaymentRecordsWillStayInBudgetForReview"),
      actionLabel: translate(locale, "plannerEditor", "deleteBooking"),
      run: async () => {
        const result = await deleteBooking(trip.id, booking.id);
        if (result.ok) {
          toast({ kind: "success", message: translate(locale, "plannerEditor", "bookingDeleted") });
          onSaved();
          return { ok: true };
        }
        return { ok: false, errorMessage: localizeUserMessage(result.error, locale, translate(locale, "plannerEditor", "couldNotDeleteBookingTryAgain")) ?? translate(locale, "plannerEditor", "couldNotDeleteBookingTryAgain") };
      },
    });
  }

  const active = editor !== null;
  const isTraveler = editor?.kind === "traveler";
  const isStop = editor?.kind === "item";
  const stop = isStop ? editor.item ?? editor.draft : undefined;
  const showOvernight = Boolean(stop?.endDayOffset || stop?.startTimeZone || stop?.endTimeZone
    || fieldErrors.endDate || fieldErrors.startTimeZone || fieldErrors.endTimeZone);
  const showStopTime = showOvernight || Boolean(stopStartTime || stopEndTime || fieldErrors.startTime || fieldErrors.endTime);
  const driveDurationValue = driveDurationMinutes ? Number(driveDurationMinutes) : null;
  const driveBufferValue = driveBufferMinutes ? Number(driveBufferMinutes) : 0;
  const driveArrivalTarget = editor?.kind === "item" ? editor.driveArrivalTarget : undefined;
  const drivePlanTargetTime = stopEndTime || driveArrivalTarget?.time || "";
  const drivePlanTargetDayOffset = stopEndTime ? (stop?.endDayOffset ?? 0) : (driveArrivalTarget?.dayOffset ?? 0);
  const driveBufferIsValid = !driveBufferMinutes || Number.isInteger(driveBufferValue);
  const suggestedDeparture = isDrivingStop && drivePlanTargetTime && driveDurationValue && Number.isInteger(driveDurationValue) && driveBufferIsValid
    ? (() => {
        const estimate = estimateDriveDeparture(drivePlanTargetTime, driveDurationValue, driveBufferValue);
        return estimate ? { ...estimate, dayOffset: estimate.dayOffset + drivePlanTargetDayOffset } : null;
      })()
    : null;
  const estimatedArrival = isDrivingStop && stopStartTime && driveDurationValue && Number.isInteger(driveDurationValue)
    ? estimateDriveArrival(stopStartTime, driveDurationValue, Number.isInteger(driveBufferValue) ? driveBufferValue : 0)
    : null;
  const arrivalTimeGap = estimatedArrival && driveArrivalTarget && !stopEndTime
    ? driveArrivalTarget.dayOffset * 1440 + Number(driveArrivalTarget.time.slice(0, 2)) * 60 + Number(driveArrivalTarget.time.slice(3, 5))
      - estimatedArrival.dayOffset * 1440
      - Number(estimatedArrival.time.slice(0, 2)) * 60
      - Number(estimatedArrival.time.slice(3, 5))
    : null;
  const drivingDirectionsUrl = isDrivingStop ? googleMapsDrivingDirectionsUrl(stopOrigin, stopDestination) : null;
  const contextDayId = editor?.kind === "day" ? editor.dayId
    : editor?.kind === "item" ? (stopDayId || editor.dayId) : undefined;
  const contextDay = trip.days.find(({ id }) => id === contextDayId);
  const tripPlaces = [...new Set([
    trip.location,
    ...trip.bookings.filter(({ status }) => status === "ACTIVE").flatMap(({ location, returnLocation }) => [location, returnLocation]),
    ...trip.days.flatMap(({ items }) => items.flatMap(({ location, origin, destination }) => [location, origin, destination])),
  ].flatMap((place) => place?.trim() && place.trim().length <= 160 ? [place.trim()] : []))];
  const rentalPlaces = rental ? tripPlaces : [];
  const rentalDays = rental ? estimatedRentalDays(bookingDates.start, bookingDates.end, bookingTimes.start, bookingTimes.end) : null;
  const dialogContext = contextDay ? new Date(`${contextDay.date}T00:00:00Z`).toLocaleDateString(locale, {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
  }) : undefined;

  const editorIcon = editor?.kind === "trip" ? <MapPinned />
    : editor?.kind === "day" ? <CalendarDays />
      : editor?.kind === "traveler" ? <Users />
        : editor?.kind === "item" ? (isDrivingStop ? <CarFront /> : <MapPin />)
          : editor?.kind === "booking" ? (bookingKind === "RENTAL" ? <CarFront /> : bookingKind === "PASS" ? <Ticket /> : <BedDouble />)
            : editor?.kind === "money" ? <Wallet /> : null;
  const saveLabel = editor ? { trip: translate(locale, "plannerEditor", "saveTrip"), day: translate(locale, "plannerEditor", "saveDay"), traveler: editor.kind === "traveler" && editor.traveler ? translate(locale, "plannerEditor", "saveTraveler") : translate(locale, "plannerEditor", "addTraveler"), item: translate(locale, "plannerEditor", isDrivingStop ? "saveDrive" : stopCategory === "TRANSPORT" ? "saveTravel" : "saveStop"), booking: translate(locale, "plannerEditor", "saveBooking"), money: translate(locale, "plannerEditor", "saveCost") }[editor.kind] : translate(locale, "plannerEditor", "save");
  return <>
      <Dialog open={active} onOpenChange={(open) => { if (!open && !pending && !uploadingFiles) onClose(); }}>
    <AppDialog title={title} description={dialogContext} icon={editorIcon} placement={isDay || isTraveler || editor?.kind === "money" ? "center" : "editor"}
      className={cn("planner-editor", isTraveler && "traveler-editor", isStop && "stop-editor")}
      closeLabel={translate(thai, "plannerEditor", "closeEditor")} closeDisabled={pending || uploadingFiles}>
      <div className="app-dialog-body">
      {!canEdit && <Message>{translate(locale, "plannerEditor", "thisTripIsViewOnly")}</Message>}
      {extendDates && <div className="confirmation-panel">
        <strong>{translate(locale, "plannerEditor", "bookingAddsDays", { count: extendDates.length })}</strong>
        <span>{extendDates.map((date) => new Date(`${date}T00:00:00`).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })).join(" · ")}</span>
        <div className="confirmation-actions">
          <Button type="button" variant="outline" disabled={pending} onClick={() => { setExtendDates(null); setPendingBooking(null); }}>{translate(locale, "plannerEditor", "reviewBooking")}</Button>
          <Button type="button" disabled={pending} onClick={async () => {
            if (!pendingBooking) return;
            setPending(true);
            await runBooking(pendingBooking, true);
          }}>{pending ? translate(locale, "plannerEditor", "saving") : translate(locale, "plannerEditor", "addDaysAndSave")}</Button>
        </div>
      </div>}

      <div hidden={Boolean(extendDates)} aria-disabled={!canEdit} onInvalidCapture={(event) => {
        for (let element = (event.target as HTMLElement).parentElement; element && element !== event.currentTarget; element = element.parentElement) {
          if (element instanceof HTMLDetailsElement) element.open = true;
        }
      }}>
        {editor?.kind === "trip" && <form id={formId} className="planner-form" onSubmit={submitTrip}>
          <Field label={translate(locale, "plannerEditor", "tripName")} error={fieldErrors.title}><FieldInput name="title" required maxLength={100} defaultValue={trip.title} disabled={!canEdit} /></Field>
          <Field label={translate(locale, "plannerEditor", "destination")}><FieldInput name="location" maxLength={120} defaultValue={trip.location ?? ""} placeholder={translate(locale, "plannerEditor", "kyotoJapan")} disabled={!canEdit} /></Field>
          <Field label={translate(locale, "plannerEditor", "defaultCurrencyForNewCosts")} error={fieldErrors.currency}><CurrencyPicker locale={locale} defaultValue={trip.currency} preferred={preferredCurrencies} disabled={!canEdit} /></Field>
          <div className="planner-editor-sections">
            <EditorSection title={translate(locale, "plannerEditor", "coverPhoto")} icon={Palette} open={Boolean(fieldErrors.coverImageUrl) || undefined}>
              <GroupField label={translate(locale, "plannerEditor", "imageUrl")} error={fieldErrors.coverImageUrl}><ImageUploadField key={`cover-${trip.id}-${trip.coverImageUrl ?? "empty"}`} tripId={trip.id} name="coverImageUrl" defaultValue={trip.coverImageUrl ?? ""} locale={locale} disabled={!canEdit} /></GroupField>
            </EditorSection>
            <EditorSection title={translate(locale, "plannerEditor", "tripFiles")} icon={Paperclip} open={Boolean(fieldErrors.attachments) || undefined}>
              <FileAttachmentsField key={`trip-files-${trip.id}`} tripId={trip.id} locale={locale} defaultValue={trip.attachments} disabled={!canEdit} onUploadingChange={setUploadingFiles} />
              {fieldErrors.attachments && <small className="field-error" role="alert">{fieldErrors.attachments}</small>}
            </EditorSection>
          </div>
        </form>}

        {editor?.kind === "day" && <form id={formId} className="planner-form" onSubmit={submitDay}>
            <Field label={translate(locale, "plannerEditor", "dayTitle")}><FieldInput name="title" maxLength={120} defaultValue={contextDay?.title ?? ""} placeholder={translate(locale, "plannerEditor", "dayTitlePlaceholder")} disabled={!canEdit} /></Field>
            <Field label={translate(locale, "plannerEditor", "route")}><FieldInput name="route" maxLength={160} defaultValue={contextDay?.route ?? ""} placeholder={translate(locale, "plannerEditor", "routePlaceholder")} disabled={!canEdit} /></Field>

        </form>}

        {editor?.kind === "traveler" && <form id={formId} className="planner-form" onSubmit={submitTraveler}>
          <Field label={translate(locale, "plannerEditor", "travelerName")} error={fieldErrors.name}><FieldInput name="name" required maxLength={80} defaultValue={editor.traveler?.name ?? ""} placeholder={translate(locale, "plannerEditor", "alexMorgan")} disabled={!canEdit} /></Field>
          <EditorSection title={thai ? "อีเมลและวันเดินทาง" : "Email and trip days"} icon={Users}
            caption={!editor.traveler && (editor.dayId ?? selectedDayId) ? (thai ? "เพิ่มในวันที่เลือก" : "Added to the selected day") : undefined}
            open={Boolean(fieldErrors.email) || undefined}>
            <Field label={translate(locale, "plannerEditor", "emailOptional")} error={fieldErrors.email}><FieldInput name="email" type="email" maxLength={254} defaultValue={editor.traveler?.email ?? ""} placeholder={translate(locale, "plannerEditor", "emailExample")} disabled={!canEdit} /></Field>
            <TravelerDays key={editor.traveler?.id ?? editor.dayId ?? "new"} days={trip.days} locale={locale}
              initialDayIds={trip.days.filter((day) => editor.traveler
                ? day.travelerIds.includes(editor.traveler.id)
                : day.id === (editor.dayId ?? selectedDayId)).map(({ id }) => id)} disabled={!canEdit || pending} />
          </EditorSection>
        </form>}

        {editor?.kind === "item" && <form key={stopFormVersion} ref={stopForm} id={formId} className="planner-form" onSubmit={submitItem}>
          {editor.copy && <p className="field-hint">{translate(locale === "th", "plannerEditor", "chooseADayForTheCopyPhotosFilesAndCostsStayWithTheOriginal")}</p>}
          <Field label={translate(locale, "plannerEditor", isDrivingStop ? "driveTitle" : stopCategory === "TRANSPORT" ? "travelTitle" : "stopTitle")} error={fieldErrors.title}><FieldInput name="title" required maxLength={140} defaultValue={stop?.title ?? ""} placeholder={isDrivingStop ? translate(locale, "plannerClient", "drive") : stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "travelNameExample") : translate(locale, "plannerEditor", "fushimiInariShrine")} disabled={!canEdit} /></Field>
          {isDrivingStop && <datalist id={`${formId}-trip-places`}>{tripPlaces.map((place) => <option key={place} value={place} />)}</datalist>}
          {isDrivingStop ? <EditorSection title={translate(locale, "plannerEditor", "driveOptions")} icon={CarFront}>
            <div className="form-row">
              <Field label={translate(locale, "plannerEditor", "category")}><FieldSelect locale={locale} name="category" value={stopCategory} onValueChange={setStopCategory} disabled={!canEdit}>{itemCategoryValues.map((itemValue) => <SelectItem key={itemValue} value={itemValue}>{optionLabels.itemCategories[itemValue]}</SelectItem>)}</FieldSelect></Field>
              <Field label={translate(locale, "plannerEditor", "departureDay")} error={fieldErrors.dayId}><FieldSelect locale={locale} name="dayId" value={stopDayId} onValueChange={changeStopDay} disabled={!canEdit}>{trip.days.map((day) => <SelectItem key={day.id} value={day.id}>{new Date(`${day.date}T00:00:00Z`).toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" })}</SelectItem>)}</FieldSelect></Field>
            </div>
            <Field label={translate(locale, "plannerEditor", "travelMode")}><FieldSelect locale={locale} name="transportMode" value={transportMode} onValueChange={setTransportMode} emptyLabel={translate(locale, "plannerEditor", "chooseAMode")} disabled={!canEdit}>
              {transportModeGroups.map((group) => <SelectGroup key={group.id}>
                <SelectLabel>{optionLabels.transportGroups[group.id]}</SelectLabel>
                {group.options.map((value) => <SelectItem key={value} value={value}>{optionLabels.transportModes[value]}</SelectItem>)}
              </SelectGroup>)}
            </FieldSelect></Field>
          </EditorSection> : <div className="form-row">
            <Field label={translate(locale, "plannerEditor", "category")}><FieldSelect locale={locale} name="category" value={stopCategory} onValueChange={setStopCategory} disabled={!canEdit}>{itemCategoryValues.map((itemValue) => <SelectItem key={itemValue} value={itemValue}>{optionLabels.itemCategories[itemValue]}</SelectItem>)}</FieldSelect></Field>
            <Field label={stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "departureDay") : translate(locale, "plannerEditor", "day")} error={fieldErrors.dayId}><FieldSelect locale={locale} name="dayId" value={stopDayId} onValueChange={changeStopDay} disabled={!canEdit}>{trip.days.map((day) => <SelectItem key={day.id} value={day.id}>{new Date(`${day.date}T00:00:00Z`).toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" })}</SelectItem>)}</FieldSelect></Field>
          </div>}
          {stopCategory === "TRANSPORT" && <>
            {!isDrivingStop && <Field label={translate(locale, "plannerEditor", "travelMode")}><FieldSelect locale={locale} name="transportMode" value={transportMode} onValueChange={setTransportMode} emptyLabel={translate(locale, "plannerEditor", "chooseAMode")} disabled={!canEdit}>
              {transportModeGroups.map((group) => <SelectGroup key={group.id}>
                <SelectLabel>{optionLabels.transportGroups[group.id]}</SelectLabel>
                {group.options.map((value) => <SelectItem key={value} value={value}>{optionLabels.transportModes[value]}</SelectItem>)}
              </SelectGroup>)}
            </FieldSelect></Field>}
            {transportMode === "OTHER" && <Field label={translate(locale, "plannerEditor", "nameTheMode")}><FieldInput value={transportModeOther} onChange={(event) => setTransportModeOther(event.target.value)} maxLength={80} placeholder={translate(locale, "plannerEditor", "tukTukRickshawOrAnotherOption")} disabled={!canEdit} /></Field>}
            {isDrivingStop ? <div className="form-row drive-route-fields drive-route-endpoints">
              <div className="drive-route-endpoint">
                <Field label={translate(locale, "plannerEditor", "startPoint")}><FieldInput name="origin" list={`${formId}-trip-places`} maxLength={160} value={stopOrigin} onChange={(event) => setStopOrigin(event.target.value)} placeholder={translate(locale, "plannerEditor", "fushimiInariArea")} disabled={!canEdit} /></Field>
                <Field label={translate(locale, "plannerEditor", "googleMapsLinkOptional")} error={fieldErrors.originGoogleMapsUrl}><FieldInput name="originGoogleMapsUrl" type="url" maxLength={1000} value={stopOriginGoogleMapsUrl} onChange={(event) => setStopOriginGoogleMapsUrl(event.target.value)} placeholder={translate(locale, "plannerEditor", "pasteAGoogleMapsLink")} disabled={!canEdit} /></Field>
              </div>
              <div className="drive-route-endpoint">
                <Field label={translate(locale, "plannerEditor", "endPoint")}><FieldInput name="destination" list={`${formId}-trip-places`} maxLength={160} value={stopDestination} onChange={(event) => setStopDestination(event.target.value)} placeholder={translate(locale, "plannerEditor", "kyotoStation")} disabled={!canEdit} /></Field>
                <Field label={translate(locale, "plannerEditor", "googleMapsLinkOptional")} error={fieldErrors.destinationGoogleMapsUrl}><FieldInput name="destinationGoogleMapsUrl" type="url" maxLength={1000} value={stopDestinationGoogleMapsUrl} onChange={(event) => setStopDestinationGoogleMapsUrl(event.target.value)} placeholder={translate(locale, "plannerEditor", "pasteAGoogleMapsLink")} disabled={!canEdit} /></Field>
              </div>
            </div> : <div className="form-row">
              <Field label={translate(locale, "plannerEditor", "from")}><FieldInput name="origin" maxLength={160} value={stopOrigin} onChange={(event) => setStopOrigin(event.target.value)} placeholder={translate(locale, "plannerEditor", "fushimiInariArea")} disabled={!canEdit} /></Field>
              <Field label={translate(locale, "plannerEditor", "to")}><FieldInput name="destination" maxLength={160} value={stopDestination} onChange={(event) => setStopDestination(event.target.value)} placeholder={translate(locale, "plannerEditor", "kyotoStation")} disabled={!canEdit} /></Field>
            </div>}
            {isDrivingStop && <section className="drive-details" aria-labelledby={`${formId}-drive-details`}>
              <div className="drive-details-heading">
                <CarFront aria-hidden="true" />
                <div><h3 id={`${formId}-drive-details`}>{translate(locale, "plannerEditor", "drivingEstimate")}</h3><p>{translate(locale, "plannerEditor", "drivingEstimateHint")}</p></div>
              </div>
              <div className="form-row">
                <Field label={translate(locale, "plannerEditor", "distanceKm")} error={fieldErrors.driveDistanceKm}>
                  <FieldInput type="number" inputMode="decimal" min="0.1" max="20000" step="0.1" value={driveDistanceKm} onChange={(event) => setDriveDistanceKm(event.target.value)} placeholder="120.0" disabled={!canEdit} />
                </Field>
                <Field label={translate(locale, "plannerEditor", "estimatedDriveTime")} error={fieldErrors.driveDurationMinutes}>
                  <FieldInput type="number" inputMode="numeric" min="1" max="1440" step="1" value={driveDurationMinutes} onChange={(event) => setDriveDurationMinutes(event.target.value)} placeholder="90" disabled={!canEdit} />
                </Field>
              </div>
              {(driveArrivalTarget || stopEndTime) && <div className="drive-backplan" role="status">
                <p className="drive-backplan-context"><Clock aria-hidden="true" />{driveArrivalTarget
                  ? translate(locale, "plannerEditor", "nextStopStartsAt", { title: driveArrivalTarget.title, time: driveArrivalTarget.time })
                  : translate(locale, "plannerEditor", "arriveByTime", { time: stopEndTime })}</p>
                {driveArrivalTarget && stopEndTime && stopEndTime !== driveArrivalTarget.time && <p className="field-hint">{translate(locale, "plannerEditor", "arriveByTime", { time: stopEndTime })}</p>}
                {!driveDurationValue || !Number.isInteger(driveDurationValue) || !driveBufferIsValid
                  ? <p className="field-hint">{translate(locale, "plannerEditor", "addDriveTimeToSuggestDeparture")}</p>
                  : stopStartTime
                    ? arrivalTimeGap !== null && <p className={`drive-backplan-result${arrivalTimeGap < 0 ? " is-late" : ""}`}>
                      <Clock aria-hidden="true" />{arrivalTimeGap < 0
                        ? translate(locale, "plannerClient", "driveEstimateAfterNextStop", { minutes: Math.abs(arrivalTimeGap), title: driveArrivalTarget!.title })
                        : arrivalTimeGap === 0
                          ? translate(locale, "plannerEditor", "estimatedArrivalAtNextStop", { title: driveArrivalTarget!.title })
                          : translate(locale, "plannerEditor", "estimatedArrivalBeforeNextStop", { minutes: arrivalTimeGap, title: driveArrivalTarget!.title })}
                    </p>
                    : suggestedDeparture && <>
                      <p className="drive-backplan-result"><Clock aria-hidden="true" />{suggestedDeparture.dayOffset < 0
                        ? translate(locale, "plannerEditor", "leavePreviousDayAt", { time: suggestedDeparture.time })
                        : translate(locale, "plannerEditor", "leaveByTime", { time: suggestedDeparture.time })}</p>
                      {canEdit && suggestedDeparture.dayOffset === 0 && <Button type="button" variant="outline" className="drive-set-departure" onClick={() => setStopStartTime(suggestedDeparture.time)}>
                        {translate(locale, "plannerEditor", "useSuggestedDeparture", { time: suggestedDeparture.time })}
                      </Button>}
                    </>}
              </div>}
              <Field label={translate(locale, "plannerEditor", "extraDrivingTime")} error={fieldErrors.driveBufferMinutes}>
                <FieldInput type="number" inputMode="numeric" min="0" max="600" step="5" value={driveBufferMinutes} onChange={(event) => setDriveBufferMinutes(event.target.value)} placeholder="20" disabled={!canEdit} />
              </Field>
              <p className="field-hint">{translate(locale, "plannerEditor", "extraDrivingTimeHint")}</p>
              {estimatedArrival && <p className="drive-arrival-estimate"><Clock aria-hidden="true" />{translate(locale, "plannerEditor", "estimatedArrival", {
                time: estimatedArrival.time,
                nextDay: estimatedArrival.dayOffset ? translate(locale, "plannerEditor", "nextDay") : "",
              })}</p>}
              {drivingDirectionsUrl && <Button asChild type="button" variant="outline" className="drive-directions-button">
                <a href={drivingDirectionsUrl} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" />{translate(locale, "plannerClient", "openDrivingDirections")}</a>
              </Button>}
            </section>}
          </>}
          <div className="planner-editor-sections">
            <EditorSection title={translate(locale, "plannerEditor", "time")} icon={Clock}
              open={showStopTime || undefined}>
              <div className="form-row">
                <Field label={stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "departureTime") : translate(locale, "plannerEditor", "startTime")} error={fieldErrors.startTime}><ClearableDateTimeInput name="startTime" type="time" value={stopStartTime} onValueChange={setStopStartTime} locale={locale} disabled={!canEdit} /></Field>
                <Field label={stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "arrivalTime") : translate(locale, "plannerEditor", "endTime")} error={fieldErrors.endTime}><ClearableDateTimeInput name="endTime" type="time" value={stopEndTime} onValueChange={setStopEndTime} locale={locale} disabled={!canEdit} /></Field>
              </div>
              <EditorSection title={translate(locale, "plannerEditor", "overnightTimeZones")} icon={Globe2} open={showOvernight || undefined}>
                <Field label={stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "arrivalDateOptional") : translate(locale, "plannerEditor", "endDateOptional")} error={fieldErrors.endDate}><ClearableDateTimeInput type="date" value={stopEndDate} onValueChange={setStopEndDate} locale={locale} disabled={!canEdit} /></Field>
                <p className="field-hint">{translate(locale, "plannerEditor", "leaveTheEndDateBlankForSameDayStops")}</p>
                <div className="form-row">
                  <Field label={stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "departureTimeZone") : translate(locale, "plannerEditor", "startTimeZone")} error={fieldErrors.startTimeZone}><TimeZoneField name="startTimeZone" defaultValue={editor.item?.startTimeZone ?? ""} locale={locale} disabled={!canEdit} /></Field>
                  <Field label={stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "arrivalTimeZone") : translate(locale, "plannerEditor", "endTimeZone")} error={fieldErrors.endTimeZone}><TimeZoneField name="endTimeZone" defaultValue={editor.item?.endTimeZone ?? ""} locale={locale} disabled={!canEdit} /></Field>
                </div>
              </EditorSection>
            </EditorSection>
            <EditorSection title={translate(locale, "plannerEditor", "travelers")} icon={Users} caption={stopAttendanceMode === "SELECTED" ? translate(locale, "plannerEditor", "oneSelectedCount", { count: stopTravelerIds.length }) : (thai ? "ทุกคนในวันนี้" : "Everyone on this day")} open={stopAttendanceMode === "SELECTED" || undefined}>
              <input type="hidden" name="attendanceMode" value={stopAttendanceMode} />
              <label className="check-row">
                <Checkbox checked={stopAttendanceMode === "SELECTED"} disabled={!canEdit}
                  onCheckedChange={(checked) => setStopAttendanceMode(checked === true ? "SELECTED" : "FOLLOW_DAY")} />
                <span>{thai ? "เลือกเฉพาะบางคน" : "Only some travelers are joining"}</span>
              </label>
              {stopAttendanceMode === "SELECTED" && <div className="stop-attendance-list">
                {trip.travelers.map(({ id, name }) => <label className="check-row" key={id}>
                  <Checkbox name="travelerIds" value={id} checked={stopTravelerIds.includes(id)} disabled={!canEdit}
                    onCheckedChange={(checked) => setStopTravelerIds((ids) => checked === true ? [...ids, id] : ids.filter((candidate) => candidate !== id))} />
                  <span>{name}</span>
                </label>)}
                {trip.travelers.length === 0 && <p className="field-hint">{translate(locale, "plannerEditor", "addTravelersFirst")}</p>}
                {trip.travelers.length > 1 && <Button type="button" variant="ghost" className="stop-attendance-select-all" disabled={!canEdit} onClick={() => setStopTravelerIds(trip.travelers.map(({ id }) => id))}>{translate(locale, "plannerEditor", "selectAllTravelers")}</Button>}
              </div>}
            </EditorSection>
            <EditorSection title={isDrivingStop ? translate(locale, "plannerEditor", "driveRouteAndVehicle") : stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "stationBooking") : translate(locale, "plannerEditor", "placeMap")} icon={isDrivingStop ? CarFront : MapPin}
              open={Boolean(fieldErrors.googleMapsUrl || fieldErrors.transportBookingId) || undefined}
              caption={!isDrivingStop ? editor.item?.location ?? undefined : undefined}>
              {isDrivingStop ? <>
                <input type="hidden" name="location" value={editor.item?.location ?? ""} />
                <Field label={translate(locale, "plannerEditor", "routeGoogleMapsLinkOptional")} error={fieldErrors.googleMapsUrl}><FieldInput name="googleMapsUrl" type="url" maxLength={1000} defaultValue={editor.item?.googleMapsUrl ?? ""} placeholder={translate(locale, "plannerEditor", "pasteAGoogleMapsLink")} disabled={!canEdit} /></Field>
              </> : <>
                <Field label={stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "stationOrTerminal") : translate(locale, "plannerEditor", "location")}><FieldInput name="location" maxLength={160} defaultValue={editor.item?.location ?? ""} placeholder={stopCategory === "TRANSPORT" ? translate(locale, "plannerEditor", "stationDetails") : translate(locale, "plannerEditor", "addressOrMeetingPoint")} disabled={!canEdit} /></Field>
                <Field label={translate(locale, "plannerEditor", "googleMapsLinkOptional")} error={fieldErrors.googleMapsUrl}><FieldInput name="googleMapsUrl" type="url" maxLength={1000} defaultValue={editor.item?.googleMapsUrl ?? ""} placeholder={translate(locale, "plannerEditor", "pasteAGoogleMapsLink")} disabled={!canEdit} /></Field>
              </>}
              {stopCategory === "TRANSPORT" && <Field label={translate(locale, "plannerEditor", "useARentalOrPass")} error={fieldErrors.transportBookingId}>
                <FieldSelect locale={locale} name="transportBookingId" defaultValue={editor.item?.transportBookingId ?? ""} emptyLabel={translate(locale, "plannerEditor", "noBookingLinked")} disabled={!canEdit}>
                  {trip.bookings.filter((booking) => booking.kind === "RENTAL" || booking.kind === "PASS").map((booking) => (
                    <SelectItem key={booking.id} value={booking.id}>{booking.title}{booking.status === "CANCELLED" ? (translate(thai, "plannerEditor", "cancelled")) : ""}</SelectItem>
                  ))}
                </FieldSelect>
              </Field>}
            </EditorSection>
            <EditorSection title={translate(locale, "plannerEditor", "notesPhotosFiles")} icon={Paperclip} open={Boolean(fieldErrors.imageUrl || fieldErrors.links || fieldErrors.attachments) || undefined}>
              <Field label={translate(locale, "plannerEditor", "notes")}><textarea className="planner-textarea" name="notes" rows={3} maxLength={3000} defaultValue={editor.item?.notes ?? ""} placeholder={translate(locale, "plannerEditor", "addANote")} disabled={!canEdit} /></Field>
              <GroupField label={translate(locale, "plannerEditor", "photosAndLinks")} error={fieldErrors.links || fieldErrors.imageUrl}>
                <ImageUploadField key={`stop-upload-${editor.item?.id ?? "new"}-${editor.item?.imageUrl ?? "empty"}`} tripId={trip.id} name="imageUrl" defaultValue={isPrivateTripImageUrl(editor.item?.imageUrl ?? "", trip.id) ? editor.item?.imageUrl ?? "" : ""} locale={locale} disabled={!canEdit} uploadOnly />
                <ResourceUrlsField key={`stop-urls-${editor.item?.id ?? "new"}`} locale={locale} defaultValue={editor.item?.links ?? []} legacyImageUrl={editor.item?.imageUrl && !isPrivateTripImageUrl(editor.item.imageUrl, trip.id) ? editor.item.imageUrl : ""} disabled={!canEdit} />
              </GroupField>
              <FileAttachmentsField key={`stop-files-${editor.item?.id ?? "new"}`} tripId={trip.id} locale={locale} defaultValue={editor.item?.attachments ?? []} disabled={!canEdit} onUploadingChange={setUploadingFiles} />
              {fieldErrors.attachments && <small className="field-error" role="alert">{fieldErrors.attachments}</small>}
            </EditorSection>
            <EditorSection title={translate(locale, "plannerEditor", "icon")} icon={Palette} open={Boolean(fieldErrors.icon) || undefined}>
              <Field label={translate(locale, "plannerEditor", "icon")} error={fieldErrors.icon}><FieldSelect locale={locale} name="icon" contentClassName="booking-icon-menu" value={stopIcon} onValueChange={(value) => setStopIcon(value as BookingIcon | "DEFAULT")} disabled={!canEdit}>
                <SelectItem value="DEFAULT">{translate(locale, "plannerEditor", "categoryDefault")}</SelectItem>
                {bookingIconGroups.map((group) => <SelectGroup key={group.id}>
                  <SelectLabel>{optionLabels.bookingGroups[group.id]}</SelectLabel>
                  {group.options.map(({ value }) => <SelectItem key={value} value={value}><span className="booking-icon-option"><BookingIconGlyph icon={value} size={16} />{optionLabels.bookingIcons[value]}</span></SelectItem>)}
                </SelectGroup>)}
              </FieldSelect></Field>
            </EditorSection>
          </div>
        </form>}

        {editor?.kind === "booking" && <form id={formId} className="planner-form" onSubmit={submitBooking}>
          <Field label={translate(locale, "plannerEditor", "bookingName")} error={fieldErrors.title}><FieldInput name="title" required maxLength={140} defaultValue={editor.booking?.title ?? ""} placeholder={bookingKind === "RENTAL" ? translate(locale, "plannerEditor", "rentalNameExample") : bookingKind === "PASS" ? translate(locale, "plannerEditor", "jrPass") : translate(locale, "plannerEditor", "hotelInOsaka")} disabled={!canEdit} /></Field>
          <Field label={translate(locale, "plannerEditor", "type")}><FieldSelect locale={locale} name="kind" value={bookingKind} onValueChange={changeBookingKind} disabled={!canEdit}><SelectItem value="STAY">{translate(locale, "plannerEditor", "stay")}</SelectItem><SelectItem value="RENTAL">{translate(locale, "plannerEditor", "rental")}</SelectItem><SelectItem value="PASS">{translate(locale, "plannerEditor", "ticketOrPass")}</SelectItem></FieldSelect></Field>
          {rental ? <div className="rental-editor-route">
            <section className="rental-editor-endpoint" aria-labelledby={`${formId}-pickup`}>
              <h3 id={`${formId}-pickup`}><MapPin aria-hidden="true" />{translate(locale, "plannerClient", "pickup")}</h3>
              <RentalPlaceField name="location" label={translate(locale, "plannerEditor", "pickupLocation")} value={bookingLocation}
                onChange={setBookingLocation} places={rentalPlaces} locale={locale} disabled={!canEdit} />
              <Field label={translate(locale, "plannerEditor", "pickupMapsLink")} error={fieldErrors.googleMapsUrl}>
                <RentalMapInput name="googleMapsUrl" location={bookingLocation} locale={locale} value={pickupMapsUrl}
                  onChange={(event) => setPickupMapsUrl(event.target.value)} disabled={!canEdit} />
              </Field>
              <div className="rental-date-time">
                <Field label={translate(locale, "plannerEditor", "pickupDate")} error={fieldErrors.startDate}><FieldInput name="startDate" type="date" required value={bookingDates.start} onChange={(event) => changeBookingStart(event.target.value)} disabled={!canEdit} /></Field>
                <Field label={translate(locale, "plannerEditor", "pickupTime")} error={fieldErrors.startTime}><ClearableDateTimeInput name="startTime" type="time" value={bookingTimes.start} onValueChange={(start) => setBookingTimes((times) => ({ ...times, start }))} locale={locale} disabled={!canEdit} /></Field>
              </div>
            </section>
            <section className="rental-editor-endpoint" aria-labelledby={`${formId}-return`}>
              <h3 id={`${formId}-return`}><MapPin aria-hidden="true" />{translate(locale, "plannerClient", "return")}</h3>
              <label className="check-row rental-same-place">
                <Checkbox checked={sameReturnLocation} disabled={!canEdit} onCheckedChange={(checked) => {
                  setSameReturnLocation(checked === true);
                  setFieldErrors({ ...fieldErrors, returnLocation: "", returnGoogleMapsUrl: "" });
                }} />
                <span>{translate(locale, "plannerEditor", "returnToPickup")}</span>
              </label>
              {!sameReturnLocation && <>
                <RentalPlaceField name="returnLocation" label={translate(locale, "plannerEditor", "returnLocation")}
                  value={returnLocation} onChange={(value) => {
                    setReturnLocation(value);
                    if (fieldErrors.returnLocation) setFieldErrors({ ...fieldErrors, returnLocation: "" });
                  }} places={rentalPlaces} locale={locale} disabled={!canEdit} error={fieldErrors.returnLocation} />
                <Field label={translate(locale, "plannerEditor", "returnMapsLink")} error={fieldErrors.returnGoogleMapsUrl}>
                  <RentalMapInput name="returnGoogleMapsUrl" location={returnLocation} locale={locale} value={returnMapsUrl}
                    onChange={(event) => setReturnMapsUrl(event.target.value)} disabled={!canEdit} />
                </Field>
              </>}
              <div className="rental-date-time">
                <Field label={translate(locale, "plannerEditor", "returnDate")} error={fieldErrors.endDate}><FieldInput name="endDate" type="date" required min={bookingDates.start || undefined} value={bookingDates.end} onChange={(event) => setBookingDates((dates) => ({ ...dates, end: event.target.value }))} disabled={!canEdit} /></Field>
                <Field label={translate(locale, "plannerEditor", "returnTime")} error={fieldErrors.endTime}><ClearableDateTimeInput name="endTime" type="time" value={bookingTimes.end} onValueChange={(end) => setBookingTimes((times) => ({ ...times, end }))} locale={locale} disabled={!canEdit} /></Field>
              </div>
            </section>
            {rentalDays !== null && <p className="rental-editor-duration" aria-live="polite">
              <CalendarDays aria-hidden="true" />
              {translate(locale, "plannerEditor", "estimatedRentalDuration", { duration: translate(locale, "plannerClient", rentalDays === 1 ? "dayCountOne" : "dayCountMany", { count: rentalDays }) })}
            </p>}
          </div> : <div className="form-row">
            <Field label={bookingKind === "PASS" ? translate(locale, "plannerEditor", "validFrom") : translate(locale, "plannerEditor", "checkInDate")} error={fieldErrors.startDate}><FieldInput name="startDate" type="date" required value={bookingDates.start} onChange={(event) => changeBookingStart(event.target.value)} disabled={!canEdit} /></Field>
            <Field label={bookingKind === "PASS" ? translate(locale, "plannerEditor", "validThrough") : translate(locale, "plannerEditor", "checkoutDate")} error={fieldErrors.endDate}><FieldInput name="endDate" type="date" required value={bookingDates.end} onChange={(event) => setBookingDates((dates) => ({ ...dates, end: event.target.value }))} disabled={!canEdit} /></Field>
          </div>}
          <div className="planner-editor-sections">
            {trip.travelers.length > 0 && <EditorSection title={translate(locale === "th", "plannerEditor", "travelers")} icon={Users}>
              <div className="editor-check-list">
                {trip.travelers.map((traveler) => <label className="check-row" key={traveler.id}>
                  <input type="checkbox" name="travelerIds" value={traveler.id} defaultChecked={editor.booking?.travelerIds.includes(traveler.id) ?? false} disabled={!canEdit} />
                  <span>{traveler.name}</span>
                </label>)}
                {canEdit && trip.travelers.length > 1 && <Button variant="ghost" className="text-action" type="button" onClick={(event) => event.currentTarget.closest("form")?.querySelectorAll<HTMLInputElement>('input[name="travelerIds"]').forEach((input) => { input.checked = true; })}>{translate(locale === "th", "plannerEditor", "selectAllTravelers")}</Button>}
              </div>
            </EditorSection>}
            {bookingKind === "STAY" && <EditorSection title={translate(locale, "plannerEditor", "checkInCheckoutTimes")} icon={Clock}
              open={Boolean(bookingTimes.start || bookingTimes.end || fieldErrors.startTime || fieldErrors.endTime) || undefined}>
              <div className="form-row">
                <Field label={translate(locale, "plannerEditor", "checkInTime")} error={fieldErrors.startTime}><ClearableDateTimeInput name="startTime" type="time" value={bookingTimes.start} onValueChange={(start) => setBookingTimes((times) => ({ ...times, start }))} locale={locale} disabled={!canEdit} /></Field>
                <Field label={translate(locale, "plannerEditor", "checkoutTime")} error={fieldErrors.endTime}><ClearableDateTimeInput name="endTime" type="time" value={bookingTimes.end} onValueChange={(end) => setBookingTimes((times) => ({ ...times, end }))} locale={locale} disabled={!canEdit} /></Field>
              </div>
            </EditorSection>}
            <EditorSection title={translate(locale, "plannerEditor", rental ? "rentalProviderAndDays" : "placeProvider")} icon={rental ? CarFront : MapPin}
              open={Boolean(rental ? fieldErrors.billableDays : fieldErrors.googleMapsUrl) || undefined}>
              {!rental && <div className="form-row booking-place-row">
                <Field label={translate(locale, "plannerEditor", "location")}><FieldInput name="location" maxLength={160} value={bookingLocation} onChange={(event) => setBookingLocation(event.target.value)} placeholder={translate(locale, "plannerEditor", "placeNameOrAddress")} disabled={!canEdit} /></Field>
                <Field label={translate(locale, "plannerEditor", "googleMapsLinkOptional")} error={fieldErrors.googleMapsUrl}><FieldInput name="googleMapsUrl" type="url" maxLength={1000} value={pickupMapsUrl} onChange={(event) => setPickupMapsUrl(event.target.value)} placeholder={translate(locale, "plannerEditor", "pasteAGoogleMapsLink")} disabled={!canEdit} /></Field>
              </div>}
              <Field label={translate(locale, "plannerEditor", "provider")}><FieldInput name="vendor" maxLength={120} defaultValue={editor.booking?.vendor ?? ""} placeholder={translate(locale, "plannerEditor", "hotelAirlineRentalCompany")} disabled={!canEdit} /></Field>
              {rental && <Field label={translate(locale, "plannerEditor", "agreedRentalDays")} error={fieldErrors.billableDays}><FieldInput name="billableDays" type="number" min="1" max="366" step="1" defaultValue={editor.booking?.billableDays ?? ""} placeholder={rentalDays?.toString()} disabled={!canEdit} /></Field>}
            </EditorSection>
            <EditorSection title={translate(locale, "plannerEditor", "notesPhotosFiles")} icon={Paperclip} open={Boolean(fieldErrors.imageUrl || fieldErrors.links || fieldErrors.attachments) || undefined}>
              <Field label={translate(locale, "plannerEditor", "notes")}><textarea className="planner-textarea" name="notes" rows={3} maxLength={3000} defaultValue={editor.booking?.notes ?? ""} disabled={!canEdit} /></Field>
              <GroupField label={translate(locale, "plannerEditor", "photosAndLinks")} error={fieldErrors.links || fieldErrors.imageUrl}>
                <ImageUploadField key={`booking-upload-${editor.booking?.id ?? "new"}-${editor.booking?.imageUrl ?? "empty"}`} tripId={trip.id} name="imageUrl" defaultValue={isPrivateTripImageUrl(editor.booking?.imageUrl ?? "", trip.id) ? editor.booking?.imageUrl ?? "" : ""} locale={locale} disabled={!canEdit} uploadOnly />
                <ResourceUrlsField key={`booking-urls-${editor.booking?.id ?? "new"}`} locale={locale} defaultValue={editor.booking?.links ?? []} legacyImageUrl={editor.booking?.imageUrl && !isPrivateTripImageUrl(editor.booking.imageUrl, trip.id) ? editor.booking.imageUrl : ""} disabled={!canEdit} />
              </GroupField>
              <FileAttachmentsField key={`booking-files-${editor.booking?.id ?? "new"}`} tripId={trip.id} locale={locale} defaultValue={editor.booking?.attachments ?? []} disabled={!canEdit} onUploadingChange={setUploadingFiles} />
              {fieldErrors.attachments && <small className="field-error" role="alert">{fieldErrors.attachments}</small>}
            </EditorSection>
            <EditorSection title={translate(locale, "plannerEditor", "icon")} icon={Palette}>
              <Field label={translate(locale, "plannerEditor", "icon")}><FieldSelect locale={locale} name="icon" contentClassName="booking-icon-menu" value={bookingIcon} onValueChange={(value) => setBookingIcon(value as BookingIcon)} disabled={!canEdit}>
                  {bookingIconGroups.map((group) => <SelectGroup key={group.id}>
                    <SelectLabel>{optionLabels.bookingGroups[group.id]}</SelectLabel>
                    {group.options.map(({ value }) => <SelectItem key={value} value={value}><span className="booking-icon-option"><BookingIconGlyph icon={value} size={16} />{optionLabels.bookingIcons[value]}</span></SelectItem>)}
                </SelectGroup>)}
              </FieldSelect></Field>
            </EditorSection>
          </div>
          {bookingKind === "STAY" && editor.booking?.kind !== "STAY" && (
            <p className="field-hint">{locale === "th"
              ? "บันทึกการจองก่อน แล้วเพิ่มห้องพักจากรายการที่พักในเมนูการจอง"
              : "Save the stay, then add rooms from its card in Bookings."}</p>
          )}
          {editor.booking && canEdit && <Button variant="ghost" className="delete-booking-button" type="button" disabled={pending} onClick={() => editor.booking && confirmBookingDeletion(editor.booking)}><Trash2 aria-hidden="true" />{translate(locale, "plannerEditor", "deleteBooking")}</Button>}
        </form>}

        {editor?.kind === "money" && <form id={formId} className="planner-form cost-form" onSubmit={submitMoneyEntry}>
          <Field label={translate(locale, "plannerEditor", "costName")} error={fieldErrors.title}><FieldInput name="title" required maxLength={140} defaultValue={editor.entry?.title ?? ""} placeholder={translate(locale, "plannerEditor", "hotelRoomDinnerChildPass")} disabled={!canEdit} /></Field>
          <div className="cost-price-fields">
            <div hidden={costMethod === "FIXED"}>
              <Field label={translate(locale, "plannerEditor", "totalAmount")} error={fieldErrors.amount}><FieldInput name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required defaultValue={editor.entry?.amount ?? ""} placeholder="0.00" disabled={!canEdit || costMethod === "FIXED"} /></Field>
            </div>
            <div hidden={costMethod !== "FIXED"}>
              <Field label={translate(locale, "plannerEditor", "amountPerPerson")} error={fieldErrors.unitPrice ?? fieldErrors.amount}><FieldInput name="unitPrice" type="number" inputMode="decimal" min="0.01" step="0.01" required defaultValue={editor.entry?.unitPrice ?? ""} placeholder="0.00" disabled={!canEdit || costMethod !== "FIXED"} /></Field>
            </div>
            <Field label={translate(locale, "plannerEditor", "currency")} error={fieldErrors.currency}><CurrencyPicker compact defaultValue={editor.entry?.currency ?? defaultCostCurrency} locale={locale} preferred={preferredCurrencies} onChange={setCostCurrency} disabled={!canEdit} /></Field>
          </div>
          {editor.entry && costCurrency !== editor.entry.currency && (editor.entry.payments.length > 0 || editor.entry.shares.length > 0 || editor.entry.paymentStatus !== "UNPAID") &&
            <p className="field-hint">{translate(locale, "plannerEditor", "amountsUseCurrency", { currency: costCurrency })}</p>}
          <EditorSection title={translate(locale, "plannerEditor", "splitMethod")} icon={Users}
            caption={optionLabels.costMethods[costMethod as keyof typeof optionLabels.costMethods]}
            open={Boolean(fieldErrors.shares || fieldErrors.unitPrice) || undefined}>
            <div className="planner-field">
              <label htmlFor={costMethodId}>{translate(locale, "plannerEditor", "splitMethod")}</label>
              <Select value={costMethod} onValueChange={changeCostMethod} disabled={!canEdit || pending}>
                <SelectTrigger id={costMethodId}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {costMethodValues.filter((method) => method !== "FOLLOW" || (moneyContext !== "trip" && (!isRoomCost || editor.entry?.followsContext))).map((method) =>
                    <SelectItem key={method} value={method}>{optionLabels.costMethods[method]}</SelectItem>)}
                </SelectContent>
              </Select>
              {costMethod === "FOLLOW" && <p className="field-hint">{translate(locale, "plannerEditor", "updatesWithLinkedTravelers")}</p>}
            </div>
            {costScope === "PERSONAL" && <div className="planner-field">
              <label htmlFor={`${costMethodId}-person`}>{translate(locale, "plannerEditor", "traveler")}</label>
              <Select value={personalTravelerId} onValueChange={setPersonalTravelerId} disabled={!canEdit}>
                <SelectTrigger id={`${costMethodId}-person`}><SelectValue placeholder={translate(locale, "plannerEditor", "chooseATraveler")} /></SelectTrigger>
                <SelectContent>{trip.travelers.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent>
              </Select>
            </div>}
            {["EQUAL", "FIXED", "CUSTOM"].includes(costMethod) && <fieldset className="editor-check-list">
              <legend className="text-sm font-medium">{translate(locale, "plannerEditor", "travelers")}</legend>
              {trip.travelers.map(({ id, name }) => <div className="cost-share-check" key={id}>
                <label className="check-row">
                  <Checkbox checked={costTravelerIds.includes(id)} disabled={!canEdit} onCheckedChange={(checked) =>
                    setCostTravelerIds((ids) => checked === true ? [...ids, id] : ids.filter((candidate) => candidate !== id))} />
                  <span>{name}</span>
                </label>
                {costMethod === "CUSTOM" && <input className="share-input" type="number" min="0" step="0.01" value={costShares[id] ?? ""}
                  onChange={(event) => setCostShares({ ...costShares, [id]: event.target.value })}
                  placeholder="0.00" aria-label={translate(locale, "plannerEditor", "shareForPerson", { name })} disabled={!canEdit || !costTravelerIds.includes(id)} />}
              </div>)}
              {!trip.travelers.length && <p className="field-hint">{translate(locale, "plannerEditor", "addTravelersOrChooseTripTotal")}</p>}
              {trip.travelers.length > 1 && <Button type="button" variant="ghost" disabled={!canEdit} onClick={() =>
                setCostTravelerIds(costTravelerIds.length === trip.travelers.length ? [] : trip.travelers.map(({ id }) => id))
              }>{costTravelerIds.length === trip.travelers.length ? translate(locale, "plannerEditor", "clearSelection") : translate(locale, "plannerEditor", "selectAll")}</Button>}
            </fieldset>}
            {fieldErrors.shares && <small className="field-error" role="alert">{fieldErrors.shares}</small>}
          </EditorSection>
          <div className="planner-editor-sections">
            <EditorSection title={translate(locale, "plannerEditor", "costDetails")} icon={Link2} open={Boolean(fieldErrors.context) || undefined}
              caption={costStage === "ESTIMATE" ? translate(locale, "plannerEditor", "estimate") : undefined}>
              <label className="check-row cost-estimate-field">
                <Checkbox checked={costStage === "ESTIMATE"} disabled={!canEdit} onCheckedChange={(checked) => setCostStage(checked === true ? "ESTIMATE" : "ACTUAL")} />
                <span>{translate(locale, "plannerEditor", "thisIsAnEstimate")}</span>
              </label>
              <div className="form-row cost-context-fields">
                <Field label={translate(locale, "plannerEditor", "category")}><FieldSelect locale={locale} name="category" defaultValue={editor.entry?.category ?? "OTHER"} disabled={!canEdit}>{moneyCategoryValues.map((itemValue) => <SelectItem key={itemValue} value={itemValue}>{optionLabels.moneyCategories[itemValue]}</SelectItem>)}</FieldSelect></Field>
                <Field label={translate(locale, "plannerEditor", "connectedTo")} error={fieldErrors.context}><FieldSelect locale={locale} value={moneyContext} onValueChange={(nextContext) => { setMoneyContext(nextContext); if (nextContext === "trip" && followsContext) changeCostMethod("UNASSIGNED"); }} disabled={!canEdit || isRoomCost}>
                  <SelectItem value="trip">{translate(locale, "plannerEditor", "tripWideCost")}</SelectItem>
                  {trip.days.length > 0 && <SelectGroup><SelectLabel>{translate(locale, "plannerEditor", "days")}</SelectLabel>{trip.days.map((day) => <SelectItem key={day.id} value={`day:${day.id}`}>{new Date(`${day.date}T00:00:00Z`).toLocaleDateString(locale, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}{day.title ? ` · ${day.title}` : ""}</SelectItem>)}</SelectGroup>}
                  {trip.bookings.length > 0 && <SelectGroup><SelectLabel>{translate(locale, "plannerEditor", "bookings")}</SelectLabel>{trip.bookings.map((booking) => <SelectItem key={booking.id} value={`booking:${booking.id}`}>{booking.title}</SelectItem>)}</SelectGroup>}
                  {trip.days.flatMap((day) => day.items).length > 0 && <SelectGroup><SelectLabel>{translate(locale, "plannerEditor", "stops")}</SelectLabel>{trip.days.flatMap((day) => day.items).map((item) => <SelectItem key={item.id} value={`item:${item.id}`}>{item.title}</SelectItem>)}</SelectGroup>}
                </FieldSelect></Field>
              </div>
            </EditorSection>
            {costStage === "ACTUAL" && <EditorSection title={translate(locale, "plannerEditor", "payments")} icon={Wallet} open={Boolean(fieldErrors.payments) || undefined}
              caption={costPayments.length ? String(costPayments.length) : paymentOptions[costPaymentStatus] ?? paymentOptions.UNPAID}>
              {costPayments.length === 0 && <div className="form-row">
                <Field label={translate(locale, "plannerEditor", "paymentStatus")}><FieldSelect locale={locale} value={costPaymentStatus} onValueChange={setCostPaymentStatus} disabled={!canEdit}>{paymentStatusValues.map((itemValue) => <SelectItem key={itemValue} value={itemValue}>{optionLabels.paymentOptions[itemValue]}</SelectItem>)}</FieldSelect></Field>
                {trip.travelers.length > 0 && <Field label={translate(locale, "plannerEditor", "paidByOptional")}><FieldSelect locale={locale} value={costPayerId} onValueChange={setCostPayerId} emptyLabel={translate(locale, "plannerEditor", "chooseATraveler")} disabled={!canEdit}>{trip.travelers.map((traveler) => <SelectItem key={traveler.id} value={traveler.id}>{traveler.name}</SelectItem>)}</FieldSelect></Field>}
              </div>}
              <PaymentRecords payments={costPayments} onChange={setCostPayments} travelers={trip.travelers} canEdit={canEdit} error={fieldErrors.payments} locale={locale} />
            </EditorSection>}
            <EditorSection title={translate(locale, "plannerEditor", "receiptsFiles")} icon={Paperclip} open={Boolean(fieldErrors.attachments) || undefined}>
              <FileAttachmentsField key={`cost-files-${editor.entry?.id ?? "new"}`} tripId={trip.id} locale={locale} defaultValue={editor.entry?.attachments ?? []} disabled={!canEdit} onUploadingChange={setUploadingFiles} />
              {fieldErrors.attachments && <small className="field-error" role="alert">{fieldErrors.attachments}</small>}
            </EditorSection>
          </div>
        </form>}
      </div>
      </div>
      {!extendDates && (
        <div className="app-dialog-footer">
          <DialogClose asChild><Button type="button" variant="ghost" disabled={pending || uploadingFiles}>{translate(locale, "plannerEditor", "cancel")}</Button></DialogClose>
          <Button type="submit" form={formId} disabled={pending || uploadingFiles || !canEdit}>{pending ? translate(locale, "plannerEditor", "saving") : uploadingFiles ? translate(locale, "plannerEditor", "uploading") : saveLabel}</Button>
          {canAddAnother && <Button type="submit" form={formId} value="add-another" variant="outline" disabled={pending || uploadingFiles}>
            {translate(locale, "plannerEditor", "saveAndAddAnother")}
          </Button>}
        </div>
      )}
    </AppDialog>
  </Dialog>
  <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} locale={locale} />
  </>;
}
