"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
  ArrowUp, ArrowDown, ExternalLink, BedDouble, CalendarDays, CalendarRange,
  ArrowRight, CarFront, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Copy, FileJson, GripVertical,
  MapPin, MoreHorizontal, Pencil, Plus, Route, Ticket, Trash2, Users, Utensils, Wallet, X,
} from "lucide-react";
import { BookingIconGlyph } from "@/components/booking-icon";
import { MapLink } from "@/components/map-link";
import { TravelerAvatarStack } from "@/components/traveler-avatar-stack";
import { ConfirmDialog, type Confirmation } from "@/components/ui/confirm-dialog";
import { AppDialog } from "@/components/ui/app-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { AttachedFiles, TimelineResources } from "@/components/file-attachments-field";
import { EmptyState } from "@/components/ui/empty-state";
import { addCalendarDays, dayOffset, formatTripRange } from "@/lib/trip-dates";
import { stopDurationMinutes } from "@/lib/stop-timing";
import { deleteDay, deleteMoneyEntry, deleteItem, moveBooking, moveItemToDay, reorderDayEntry, saveAttendance, setBookingStatus, sortDayByTime } from "./actions";
import { TripExport } from "@/components/trip-export";
import { PlanJsonEditor } from "./plan-json-editor";
import { AiPlannerButton } from "./ai-planner";
import { PlannerBudget } from "./planner-budget";
import { costWithoutSharesLabel, formatMoney, statusName, toCents } from "./planner-money";
import { PlannerEditor } from "./planner-editor";
import { TripDatesDialog } from "./trip-dates-dialog";
import { transportModeNames } from "./transport-modes";
import type { BookingRecord, DayRecord, EditorState, ItemRecord, MoneyEntryRecord, TripRecord } from "./types";

type Props = {
  trip: TripRecord;
  canEdit: boolean;
  locale: string;
};

type TimelineEntry =
  | { ref: string; kind: "item"; position: number; item: ItemRecord }
  | { ref: string; kind: "booking"; position: number; booking: BookingRecord };

const tabs = [
  { id: "itinerary", label: "Itinerary", thaiLabel: "แผนเที่ยว", icon: Route },
  { id: "travelers", label: "Travelers", thaiLabel: "ผู้ร่วมทริป", icon: Users },
  { id: "bookings", label: "Bookings", thaiLabel: "การจอง", icon: Ticket },
  { id: "budget", label: "Budget", thaiLabel: "งบประมาณ", icon: Wallet },
] as const;

type PlannerTab = (typeof tabs)[number]["id"];

const categoryNames: Record<string, string> = {
  ACTIVITY: "Activity", ATTRACTION: "Attraction", FOOD: "Food", TRANSPORT: "Transport", NOTE: "Note", OTHER: "Other",
  LODGING: "Lodging", ACTIVITIES: "Activities", STAY: "Stay", RENTAL: "Rental", PASS: "Pass",
};

const categoryIcons: Record<string, typeof Ticket> = {
  ACTIVITY: Ticket, ATTRACTION: MapPin, FOOD: Utensils, TRANSPORT: Route, NOTE: CalendarDays, OTHER: MapPin,
  STAY: BedDouble, RENTAL: CarFront,
  PASS: Ticket,
};

const thaiTimelineCategories: Record<string, string> = {
  ACTIVITY: "กิจกรรม", ATTRACTION: "สถานที่เที่ยว", FOOD: "อาหาร", TRANSPORT: "เดินทาง",
  NOTE: "บันทึก", OTHER: "อื่น ๆ", STAY: "ที่พัก", RENTAL: "รถเช่า", PASS: "พาส",
};

function daysBetween(from: string, to: string) {
  return dayOffset(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`));
}

function formatDay(key: string, locale: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  const date = new Date(`${key}T00:00:00Z`);
  const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  if (locale !== "th" || options.weekday !== "short") return formatter.format(date);
  // ICU versions differ on whether Thai short weekdays use initials or names.
  const weekdays = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
  return formatter.formatToParts(date).map(({ type, value }) => type === "weekday" ? weekdays[date.getUTCDay()] : value).join("");
}

function bookingEndLabel(kind: BookingRecord["kind"], thai: boolean) {
  if (kind === "STAY") return thai ? "เช็กเอาต์" : "Checkout";
  if (kind === "RENTAL") return thai ? "คืนรถ" : "Return";
  return thai ? "ใช้ได้ถึง" : "Valid through";
}

function categoryName(value: string) {
  return categoryNames[value] ?? value;
}

function usesDetailedTiming(item: ItemRecord) {
  return Boolean(item.endDayOffset || item.startTimeZone || item.endTimeZone);
}

function formatElapsed(minutes: number, locale: string) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  const thai = locale === "th";
  const parts = [
    hours ? (thai ? `${hours} ชม.` : `${hours}h`) : "",
    remainder ? (thai ? `${remainder} นาที` : `${remainder}m`) : "",
  ].filter(Boolean);
  return parts.join(" ") || (thai ? "0 นาที" : "0m");
}

function StopTimingDetails({ item, date, locale }: { item: ItemRecord; date: string; locale: string }) {
  const isTransport = item.category === "TRANSPORT";
  const endDate = addCalendarDays(date, item.endDayOffset);
  const duration = stopDurationMinutes(date, item);
  const endpoint = (day: string, time: string | null, zone: string | null) => [
    formatDay(day, locale, { month: "short", day: "numeric" }), time, zone?.replaceAll("_", " "),
  ].filter(Boolean).join(", ");
  return <dl className="stop-timing-details">
    <div><dt>{isTransport ? "Departure" : "Starts"}</dt><dd>{endpoint(date, item.startTime, item.startTimeZone)}</dd></div>
    {(item.endTime || item.endDayOffset || item.endTimeZone) ? <div><dt>{isTransport ? "Arrival" : "Ends"}</dt><dd>{endpoint(endDate, item.endTime, item.endTimeZone)}</dd></div> : null}
    {duration !== null && <div><dt>{locale === "th" ? "ระยะเวลาเดินทาง" : "Elapsed time"}</dt><dd>{formatElapsed(duration, locale)}</dd></div>}
  </dl>;
}

function ImageFallback({ src, alt, className = "" }: { src: string | null; alt: string; className?: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  if (!src || failedSource === src) return <div className={`image-fallback ${className}`} aria-label={alt || undefined} role={alt ? "img" : undefined}><MapPin size={23} aria-hidden="true" /></div>;
  // Covers can use authenticated image routes or user-supplied hosts.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={src} alt={alt} loading="lazy" onError={() => setFailedSource(src)} />;
}

type DropTarget = { kind: "day" | "entry"; id: string };

function readDropTarget(x: number, y: number): DropTarget | null {
  const element = document.elementFromPoint(x, y);
  const day = element?.closest<HTMLElement>("[data-drop-day]")?.dataset.dropDay;
  if (day) return { kind: "day", id: day };
  const entry = element?.closest<HTMLElement>("[data-entry-ref]")?.dataset.entryRef;
  return entry ? { kind: "entry", id: entry } : null;
}

function DayStrip({ days, selectedId, onSelect, onAdd, canEdit, locale, dropDay, visible }: {
  days: DayRecord[]; selectedId: string | null; onSelect: (id: string) => void; onAdd: (trigger: HTMLButtonElement) => void; canEdit: boolean; locale: string; dropDay?: string; visible: boolean;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const thai = locale === "th";
  useEffect(() => {
    const container = strip.current;
    const selected = container?.querySelector('[aria-pressed="true"]');
    if (!visible || !container || !selected) return;
    const area = container.getBoundingClientRect();
    const day = selected.getBoundingClientRect();
    if (day.left < area.left) container.scrollLeft += day.left - area.left - 2;
    else if (day.right > area.right) container.scrollLeft += day.right - area.right + 2;
  }, [days, selectedId, visible]);

  const index = Math.max(0, days.findIndex(({ id }) => id === selectedId));
  const currentDate = formatDay(days[index].date, locale, { weekday: "long", month: "short", day: "numeric" });
  const jumpLabel = thai ? "เลือกวัน" : "Choose day";
  return <div className="day-strip-wrap" data-short-trip={days.length <= 3 || undefined} data-single-day={days.length === 1 || undefined}>
    <div ref={strip} className="day-strip" role="group" aria-label={thai ? "วันเดินทาง" : "Trip days"}>
      {days.map((day, index) => {
        const date = formatDay(day.date, locale, { month: "short", day: "numeric" });
        const dayLabel = thai ? `วันที่ ${index + 1}` : `Day ${index + 1}`;
        return <button className={`day-tab${day.id === selectedId ? " is-selected" : ""}`} type="button" aria-label={`${dayLabel}, ${date}`} aria-pressed={day.id === selectedId} data-drop-day={day.id} data-drag-over={dropDay === day.id || undefined} key={day.id} onClick={() => onSelect(day.id)}>
          <span className="day-tab-copy"><span>{dayLabel}</span><strong>{date}</strong></span>
        </button>;
      })}
    </div>
    <div className="day-strip-actions">
      {days.length > 1 && <>
        <Button variant="ghost" size="icon" className="day-step" type="button" aria-label={thai ? "วันก่อนหน้า" : "Previous day"}
          disabled={index === 0} onClick={() => onSelect(days[index - 1].id)}><ChevronLeft aria-hidden="true" /></Button>
        <Select value={selectedId ?? undefined} onValueChange={onSelect}>
        <SelectTrigger className="day-jump-trigger" aria-label={`${jumpLabel}: ${currentDate}`} title={jumpLabel}>
          <CalendarDays className="day-jump-icon" size={18} aria-hidden="true" />
          <span className="day-jump-label">{currentDate}</span>
        </SelectTrigger>
        <SelectContent className="day-jump-content" fitContent>
          {days.map((day, index) => <SelectItem key={day.id} value={day.id}>
            <span className="day-jump-option">
              <strong>{thai ? `วันที่ ${index + 1}` : `Day ${index + 1}`}</strong>
              <span>{formatDay(day.date, locale)}{day.title && ` · ${day.title}`}</span>
            </span>
          </SelectItem>)}
        </SelectContent>
        </Select>
        <Button variant="ghost" size="icon" className="day-step" type="button" aria-label={thai ? "วันถัดไป" : "Next day"}
          disabled={index === days.length - 1} onClick={() => onSelect(days[index + 1].id)}><ChevronRight aria-hidden="true" /></Button>
      </>}
      {canEdit && <Button variant="ghost" className="day-add-tab" type="button"
        onClick={(event) => onAdd(event.currentTarget)}>
        <Plus aria-hidden="true" />{thai ? "เพิ่มวันที่" : "Add dates"}
      </Button>}
    </div>
  </div>;
}

type PlannerMenuAction = { label: string; icon: typeof Ticket; action: () => void };

function ItineraryOptions({ label, className, items, children, dangerItem }: {
  label: string;
  className?: string;
  items: PlannerMenuAction[];
  children?: ReactNode;
  dangerItem?: PlannerMenuAction;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const pendingAction = useRef<(() => void) | null>(null);
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button ref={trigger} type="button" variant="ghost" size="icon" className={className} aria-label={label}>
        <MoreHorizontal aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" onCloseAutoFocus={(event) => {
      const action = pendingAction.current;
      if (!action) return;
      pendingAction.current = null;
      event.preventDefault();
      trigger.current?.focus({ preventScroll: true });
      action();
    }}>
      {items.map(({ label: itemLabel, icon: Icon, action }) => (
        <DropdownMenuItem key={itemLabel} onSelect={() => { pendingAction.current = action; }}>
          <Icon />{itemLabel}
        </DropdownMenuItem>
      ))}
      {children && <><DropdownMenuSeparator />{children}</>}
      {dangerItem && <>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-destructive" onSelect={() => { pendingAction.current = dangerItem.action; }}>
          <dangerItem.icon aria-hidden="true" />{dangerItem.label}
        </DropdownMenuItem>
      </>}
    </DropdownMenuContent>
  </DropdownMenu>;
}

function plannerHeaderHeight() {
  return document.querySelector('.app-header[data-page="trip"]')?.getBoundingClientRect().height ?? 0;
}

export function PlannerClient({ trip, canEdit, locale }: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<PlannerTab>("itinerary");
  const tabsRoot = useRef<HTMLDivElement>(null);
  const tabsList = useRef<HTMLDivElement>(null);
  const tabScrollOffsets = useRef<Partial<Record<PlannerTab, number>>>({});
  const pendingTabOffset = useRef<number | null>(null);
  const [requestedDayId, setSelectedDayId] = useState(trip.days[0]?.id ?? null);
  const [sourceTarget, setSourceTarget] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [datesOpen, setDatesOpen] = useState(false);
  const [dayAttendanceDraft, setDayAttendanceDraft] = useState<{ dayId: string; ids: string[]; extraDayIds: string[] } | null>(null);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [moveBookingId, setMoveBookingId] = useState<string | null>(null);
  const [moveStartDate, setMoveStartDate] = useState("");
  const [moveMissingDates, setMoveMissingDates] = useState<string[] | null>(null);
  const [moveError, setMoveError] = useState("");
  const activePointer = useRef<{ ref: string; pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const dragFrame = useRef<number | null>(null);
  const dragPoint = useRef<{ x: number; y: number } | null>(null);
  const [timelineAnnouncement, setTimelineAnnouncement] = useState("");
  const [dragPreview, setDragPreview] = useState<{ ref: string; target: DropTarget | null } | null>(null);
  const [orderDraft, setOrderDraft] = useState<{ trip: TripRecord; dayId: string; refs: string[] } | null>(null);
  const [orderSaving, setOrderSaving] = useState(false);
  const [moveStopDraft, setMoveStopDraft] = useState<{ item: ItemRecord; destination: string } | null>(null);
  const timelineSaving = useRef(false);

  useEffect(() => () => {
    if (dragFrame.current !== null) cancelAnimationFrame(dragFrame.current);
  }, []);

  const selectedDay = trip.days.find((day) => day.id === requestedDayId) ?? trip.days[0] ?? null;
  const selectedDayId = selectedDay?.id ?? null;
  const attendanceDay = trip.days.find(({ id }) => id === dayAttendanceDraft?.dayId);
  const thai = locale === "th";
  const hasTravelers = trip.travelers.length > 0;
  const addTravelerLabel = thai ? "เพิ่มผู้ร่วมทริป" : "Add traveler";
  const chooseTravelersLabel = thai ? "เลือกผู้ร่วมทริป" : "Choose travelers";
  const dayTravelers = selectedDay ? attendees(selectedDay.travelerIds) : [];
  const dayTravelerCount = thai
    ? `ผู้ร่วมทริป ${dayTravelers.length} คน`
    : `${dayTravelers.length} traveler${dayTravelers.length === 1 ? "" : "s"}`;
  const tripTravelerCount = thai
    ? `ผู้ร่วมทริป ${trip.travelers.length} คน`
    : `${trip.travelers.length} traveler${trip.travelers.length === 1 ? "" : "s"}`;
  const tripDates = formatTripRange(trip.startsOn, trip.endsOn, locale);
  const activeBookings = trip.bookings.filter((booking) => booking.status === "ACTIVE");
  const cancelledBookings = trip.bookings.filter((booking) => booking.status === "CANCELLED");

  const selectedDayEntries: TimelineEntry[] = selectedDay ? [
    ...selectedDay.items.map((item) => ({ ref: `item:${item.id}`, kind: "item" as const, item, position: item.position })),
    ...selectedDay.bookings.flatMap(({ id, position }) => {
      const booking = trip.bookings.find((entry) => entry.id === id);
      return booking ? [{ ref: `booking:${booking.id}`, kind: "booking" as const, booking, position }] : [];
    }),
  ].sort((a, b) => a.position - b.position) : [];

  if (orderDraft?.trip === trip && orderDraft.dayId === selectedDayId) {
    const positionByRef = new Map(orderDraft.refs.map((ref, index) => [ref, index]));
    selectedDayEntries.sort((a, b) => (positionByRef.get(a.ref) ?? a.position) - (positionByRef.get(b.ref) ?? b.position));
  }

  function usesBottomTabs() {
    return tabsList.current && getComputedStyle(tabsList.current).position === "fixed";
  }

  function rememberTabScroll() {
    if (!usesBottomTabs()) return false;
    const panel = tabsRoot.current?.querySelector<HTMLElement>(".planner-content[data-state=active]");
    if (!panel) return false;
    const offset = plannerHeaderHeight() - panel.getBoundingClientRect().top;
    if (offset < -12) {
      delete tabScrollOffsets.current[activeTab];
      return false;
    }
    tabScrollOffsets.current[activeTab] = offset;
    return true;
  }

  function changeTab(value: string) {
    const nextTab = value as PlannerTab;
    if (nextTab === activeTab) return;
    const scrolledToPanel = rememberTabScroll();
    pendingTabOffset.current = usesBottomTabs()
      ? tabScrollOffsets.current[nextTab] ?? (scrolledToPanel ? -12 : null)
      : null;
    setSourceTarget(null);
    setActiveTab(nextTab);
  }

  useEffect(() => {
    const offset = pendingTabOffset.current;
    if (offset === null) return;
    pendingTabOffset.current = null;
    const panel = tabsRoot.current?.querySelector<HTMLElement>(".planner-content[data-state=active]");
    if (panel) window.scrollTo({ top: window.scrollY + panel.getBoundingClientRect().top - plannerHeaderHeight() + offset, behavior: "instant" });
  }, [activeTab]);

  useEffect(() => {
    if (!sourceTarget) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(sourceTarget);
      if (!target) return;
      const disclosure = target.closest("details");
      if (disclosure) disclosure.open = true;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [sourceTarget]);

  function renderTimelineCosts(costs: MoneyEntryRecord[], parentTitle?: string) {
    return costs.length > 0 && <div className="timeline-costs">{costs.map((cost) => {
      const amount = formatMoney(toCents(cost.amount), cost.currency, locale);
      const status = cost.scope === "REFERENCE" ? "reference" : cost.stage === "ESTIMATE" ? "estimate" : null;
      const content = <>
        <span className="timeline-cost-label">
          <Wallet size={15} aria-hidden="true" />
          {cost.title !== parentTitle ? cost.title : (thai ? "ค่าใช้จ่าย" : "Cost")}
        </span>
        <span className="timeline-cost-detail" id={`timeline-cost-amount-${cost.id}`}>
          <strong>{amount}</strong>
          {status && <small className={`cost-state cost-state--${status}`}>{status === "reference"
            ? (thai ? "อ้างอิง" : "Reference")
            : (thai ? "โดยประมาณ" : "Estimate")}</small>}
        </span>
        {canEdit && <Pencil size={14} className="timeline-cost-edit-icon" aria-hidden="true" />}
      </>;
      return canEdit ? <button key={cost.id} type="button" className="timeline-cost-row"
        aria-label={`${thai ? "แก้ไขค่าใช้จ่าย" : "Edit cost"}: ${cost.title}`}
        aria-describedby={`timeline-cost-amount-${cost.id}`}
        onClick={(event) => openEditor(event.currentTarget, { kind: "money", entry: cost })}>{content}</button>
        : <div className="timeline-cost-row" key={cost.id}>{content}</div>;
    })}</div>;
  }

  function viewCostSource(entry: MoneyEntryRecord) {
    rememberTabScroll();
    pendingTabOffset.current = null;
    if (entry.bookingId && trip.bookings.some(({ id }) => id === entry.bookingId)) {
      setActiveTab("bookings");
      setSourceTarget(`planner-booking-${entry.bookingId}`);
      return;
    }
    const stopDay = entry.itemId ? trip.days.find(({ items }) => items.some(({ id }) => id === entry.itemId)) : null;
    const day = stopDay ?? trip.days.find(({ id }) => id === entry.dayId);
    if (!day) return;
    setSelectedDayId(day.id);
    setActiveTab("itinerary");
    setSourceTarget(stopDay ? `planner-entry-item:${entry.itemId}` : `planner-day-${day.id}`);
  }

  function refreshAfterSave(dayId?: string) {
    if (dayId) setSelectedDayId(dayId);
    setEditor(null);
    setNotice("");
    router.refresh();
  }

  function openDates(trigger: HTMLButtonElement) {
    trigger.focus({ preventScroll: true });
    setDatesOpen(true);
  }

  function openAttendance(day: DayRecord, trigger: HTMLButtonElement) {
    if (!hasTravelers) {
      openEditor(trigger, { kind: "traveler", dayId: day.id });
      return;
    }
    trigger.focus({ preventScroll: true });
    setNotice("");
    setDayAttendanceDraft({ dayId: day.id, ids: day.travelerIds, extraDayIds: [] });
  }

  async function saveTimelineChange(run: () => Promise<{ ok: boolean; error?: string }>, fallback: string) {
    if (timelineSaving.current) return false;
    timelineSaving.current = true;
    setOrderSaving(true);
    setNotice("");
    setTimelineAnnouncement("");
    try {
      const result = await run();
      if (!result.ok) setNotice(result.error ?? fallback);
      return result.ok;
    } catch {
      setNotice(fallback);
      return false;
    } finally {
      timelineSaving.current = false;
      setOrderSaving(false);
    }
  }

  async function updateEntryOrder(dayId: string, ref: string, targetIndex: number) {
    if (timelineSaving.current) return;
    const refs = selectedDayEntries.map((entry) => entry.ref);
    const from = refs.indexOf(ref);
    if (from < 0 || from === targetIndex) return;
    refs.splice(from, 1);
    refs.splice(targetIndex, 0, ref);
    const previous = orderDraft;
    setOrderDraft({ trip, dayId, refs });
    if (await saveTimelineChange(() => reorderDayEntry(trip.id, dayId, ref, targetIndex), "Could not change the order.")) {
      setTimelineAnnouncement(`Moved to position ${targetIndex + 1} of ${refs.length}.`);
      router.refresh();
    } else setOrderDraft(previous);
  }

  async function moveStop(itemId: string, destination: string) {
    const saved = await saveTimelineChange(() => moveItemToDay(trip.id, itemId, destination), "Could not move the stop.");
    if (saved) {
      setSelectedDayId(destination);
      const day = trip.days.find(({ id }) => id === destination);
      if (day) setTimelineAnnouncement(`Stop moved to ${formatDay(day.date, locale)}.`);
      setMoveStopDraft(null);
      router.refresh();
    }
  }

  function clearDrag() {
    activePointer.current = null;
    dragPoint.current = null;
    if (dragFrame.current !== null) cancelAnimationFrame(dragFrame.current);
    dragFrame.current = null;
    setDragPreview(null);
  }

  function renderDropPreview() {
    dragFrame.current = null;
    const active = activePointer.current;
    const point = dragPoint.current;
    if (!active || !point) return;
    const { x, y } = point;
    const viewportHeight = document.documentElement.clientHeight;
    const scrollStep = y >= 0 && y < 48 ? -10 : y <= viewportHeight && y > viewportHeight - 48 ? 10 : 0;
    const pageY = window.scrollY;
    if (scrollStep) window.scrollBy({ top: scrollStep, behavior: "instant" });
    const target = readDropTarget(x, y);
    setDragPreview((current) => current?.ref === active.ref && current.target?.kind === target?.kind && current.target?.id === target?.id
      ? current : { ref: active.ref, target });
    if (pageY !== window.scrollY) dragFrame.current = requestAnimationFrame(renderDropPreview);
  }

  function previewDrop(event: ReactPointerEvent<HTMLButtonElement>) {
    const active = activePointer.current;
    if (!active || active.pointerId !== event.pointerId) return;
    if (!active.moved && Math.hypot(event.clientX - active.x, event.clientY - active.y) < 6) return;
    active.moved = true;
    dragPoint.current = { x: event.clientX, y: event.clientY };
    if (dragFrame.current === null) dragFrame.current = requestAnimationFrame(renderDropPreview);
  }

  async function onGripPointerUp(event: ReactPointerEvent<HTMLButtonElement>, day: DayRecord) {
    const active = activePointer.current;
    if (!active || active.pointerId !== event.pointerId) return;
    clearDrag();
    if (!active.moved) return;
    const target = readDropTarget(event.clientX, event.clientY);
    if (target?.kind === "day" && target.id !== day.id) {
      if (active.ref.startsWith("booking:")) {
        const booking = trip.bookings.find(({ id }) => id === active.ref.slice(8));
        const targetDay = trip.days.find(({ id }) => id === target.id);
        if (booking && targetDay) {
          openMoveDialog(booking);
          setMoveStartDate(addCalendarDays(booking.startDate, daysBetween(day.date, targetDay.date)));
        }
      } else {
        await moveStop(active.ref.slice(5), target.id);
      }
    } else if (target?.kind === "entry") {
      const index = selectedDayEntries.findIndex((entry) => entry.ref === target.id);
      if (index >= 0) await updateEntryOrder(day.id, active.ref, index);
    }
  }

  function confirmChange(title: string, description: string, actionLabel: string, run: () => Promise<{ ok: boolean; error?: string }>) {
    setConfirmation({
      title,
      description,
      actionLabel,
      run: async () => {
        const result = await run();
        if (!result.ok) setNotice(result.error ?? "Could not save this change.");
        else router.refresh();
      },
    });
  }

  async function submitBookingMove(confirmExtend = false) {
    if (!moveBookingId || !moveStartDate || busy) return;
    setBusy(true);
    setMoveError("");
    try {
      const result = await moveBooking(trip.id, moveBookingId, moveStartDate, confirmExtend);
      if (result.confirmationRequired) {
        setMoveMissingDates(result.missingDates ?? []);
        return;
      }
      if (!result.ok) {
        setMoveError(result.error ?? result.fieldErrors?.startDate ?? "Could not move this booking.");
        return;
      }
      setMoveBookingId(null);
      setMoveMissingDates(null);
      setMoveStartDate("");
      router.refresh();
    } catch {
      setMoveError("Could not move this booking. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function openEditor(trigger: HTMLButtonElement, nextEditor: EditorState) {
    trigger.focus({ preventScroll: true });
    setEditor(nextEditor);
  }

  function openMoveDialog(booking: BookingRecord) {
    setMoveBookingId(booking.id);
    setMoveStartDate(booking.startDate);
    setMoveMissingDates(null);
    setMoveError("");
  }

  function attendanceForItem(item: ItemRecord, day: DayRecord) {
    return item.attendanceMode === "FOLLOW_DAY" ? day.travelerIds : item.travelerIds;
  }

  function timeForEntry(entry: TimelineEntry, day: DayRecord) {
    if (entry.kind === "item") {
      if (usesDetailedTiming(entry.item)) return entry.item.startTime ?? (thai ? "ยังไม่ระบุเวลา" : "Time TBD");
      if (entry.item.startTime && entry.item.endTime) return `${entry.item.startTime} – ${entry.item.endTime}`;
      return entry.item.startTime ?? entry.item.endTime ?? (thai ? "ไม่กำหนดเวลา" : "Any time");
    }
    const booking = entry.booking;
    if (day.date === booking.startDate && day.date === booking.endDate) {
      if (booking.kind === "PASS") return thai ? "ใช้ได้วันนี้" : "Valid today";
      if (booking.startTime && booking.endTime) return `${booking.startTime} – ${booking.endTime}`;
      if (booking.startTime) return `${thai ? "เริ่ม" : "Starts"} ${booking.startTime}`;
      if (booking.endTime) return `${thai ? "สิ้นสุด" : "Ends"} ${booking.endTime}`;
      return thai ? "จอง 1 วัน" : "One-day booking";
    }
    if (day.date === booking.startDate) {
      const label = booking.kind === "STAY" ? (thai ? "เช็กอิน" : "Check-in")
        : booking.kind === "RENTAL" ? (thai ? "รับรถ" : "Pickup") : (thai ? "เริ่มใช้ได้" : "First valid day");
      return [label, booking.startTime].filter(Boolean).join(" · ");
    }
    if (day.date === booking.endDate) {
      const label = booking.kind === "PASS" ? (thai ? "ใช้ได้วันสุดท้าย" : "Last valid day") : bookingEndLabel(booking.kind, thai);
      return [label, booking.endTime].filter(Boolean).join(" · ");
    }
    if (booking.kind === "STAY") return thai ? "พักต่อ" : "Overnight stay";
    return booking.kind === "PASS" ? (thai ? "ใช้ได้วันนี้" : "Valid today") : (thai ? "อยู่ในช่วงเช่า" : "Rental in progress");
  }

  function attendees(ids: string[]) {
    return ids.map((id) => trip.travelers.find((traveler) => traveler.id === id)).filter(Boolean) as TripRecord["travelers"];
  }

  const addStop = canEdit && selectedDay && (
    <Button type="button" className="add-stop-top" onClick={(event) => openEditor(event.currentTarget, { kind: "item", dayId: selectedDay.id })}>
      <Plus aria-hidden="true" />{thai ? "เพิ่มจุดแวะ" : "Add stop"}
    </Button>
  );

  return (
    <main className="planner-main">
      <section className="trip-hero" aria-labelledby="trip-title">
        <div className="trip-hero-content">
          <div className="trip-hero-summary">
            <h1 id="trip-title">{trip.title}</h1>
            {(trip.location || tripDates || hasTravelers) && <div className="trip-hero-meta">
              {trip.location && <span><MapPin size={16} aria-hidden="true" /><MapLink location={trip.location} locale={locale} /></span>}
              {tripDates && <span><CalendarDays size={16} aria-hidden="true" />{tripDates}</span>}
              {hasTravelers && <span title={tripTravelerCount} aria-label={tripTravelerCount}><Users size={16} aria-hidden="true" />{trip.travelers.length}</span>}
            </div>}
          </div>
          <div className="trip-plan-actions" role="group" aria-label={thai ? "คำสั่งสำหรับทริป" : "Trip actions"}>
            {canEdit && <AiPlannerButton trip={trip} locale={locale} variant="secondary" />}
            <TripExport tripId={trip.id} canShare={canEdit} thai={thai} />
            {canEdit && (
              <ItineraryOptions label={thai ? "ตัวเลือกทริป" : "Trip options"} items={[
                { label: thai ? "แก้ไขข้อมูลทริป" : "Edit trip details", icon: Pencil, action: () => setEditor({ kind: "trip" }) },
                { label: thai ? "แก้ไข JSON" : "Edit JSON", icon: FileJson, action: () => setJsonOpen(true) },
              ]} />
            )}
          </div>
          <AttachedFiles attachments={trip.attachments} />
        </div>
        {trip.coverImageUrl && <div className="trip-hero-media"><ImageFallback src={trip.coverImageUrl} alt={trip.title} className="trip-hero-image" /></div>}
      </section>

      <Tabs ref={tabsRoot} value={activeTab} onValueChange={changeTab}>
        <TabsList ref={tabsList} className="planner-tabs" aria-label={thai ? "เมนูวางแผนทริป" : "Trip sections"}>
          {tabs.map(({ id, label, thaiLabel, icon: Icon }) => (
            <TabsTrigger className="planner-tab" value={id} key={id}>
              <span className="planner-tab-icon"><Icon size={18} aria-hidden="true" /></span>
              <span className="planner-tab-label">{thai ? thaiLabel : label}</span>
            </TabsTrigger>
          ))}
        </TabsList>

      {notice && <div className="planner-notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={15} /></button></div>}

      <TabsContent value="itinerary" forceMount className="planner-content itinerary-content">
        <p className="sr-only" role="status">{timelineAnnouncement}</p>
        <h2 className="sr-only">{thai ? "แผนเที่ยว" : "Itinerary"}</h2>
        {canEdit && !trip.days.some(day => day.items.length || day.bookings.length) && <div className="ai-plan-invitation"><div><strong>{thai ? "ให้ AI ช่วยร่างแผนเที่ยว" : "Start with an AI draft"}</strong><p>{thai ? "คัดลอกคำสั่งไปใช้กับ AI แล้วนำแผนกลับมาปรับต่อได้ที่นี่" : "Take a prompt to your AI, then bring the plan here to make it yours."}</p></div><AiPlannerButton trip={trip} locale={locale} /></div>}
        {trip.days.length > 0 && <DayStrip days={trip.days} selectedId={selectedDayId} onSelect={setSelectedDayId} onAdd={openDates} canEdit={canEdit} locale={locale} visible={activeTab === "itinerary"} dropDay={dragPreview?.target?.kind === "day" && dragPreview.target.id !== selectedDayId ? dragPreview.target.id : undefined} />}
        {selectedDay ? <>
          <div className="day-heading" id={`planner-day-${selectedDay.id}`} tabIndex={-1}
            data-single-day={trip.days.length === 1 || undefined} data-date-only={(!selectedDay.title && !selectedDay.route) || undefined}>
            <div className="day-heading-copy">
              {selectedDay.title && <p className="day-heading-date">{formatDay(selectedDay.date, locale, { weekday: "long", month: "short", day: "numeric" })}</p>}
              <h3 data-date-title={!selectedDay.title || undefined}>{selectedDay.title || formatDay(selectedDay.date, locale, { weekday: "long", month: "short", day: "numeric" })}</h3>
              {selectedDay.route && <p><Route size={14} aria-hidden="true" />{selectedDay.route}</p>}
            </div>
            {(canEdit || dayTravelers.length > 0) && <div className="day-attendees">
              {canEdit ? <Button variant="ghost" className="day-attendance-button" type="button" onClick={(event) => openAttendance(selectedDay, event.currentTarget)} aria-label={dayTravelers.length ? dayTravelerCount : hasTravelers ? chooseTravelersLabel : addTravelerLabel}><Users aria-hidden="true" />{dayTravelers.length ? <span className="day-attendance-label">{dayTravelerCount}</span> : hasTravelers ? chooseTravelersLabel : addTravelerLabel}</Button> : <span className="day-traveler-count" aria-label={dayTravelerCount} title={dayTravelerCount}><Users size={15} aria-hidden="true" />{dayTravelers.length}</span>}
              <TravelerAvatarStack travelers={dayTravelers} />
            </div>}
            {canEdit && <div className="day-heading-actions">
              {selectedDayEntries.length > 0 && addStop}
              <ItineraryOptions className="day-options-trigger" label={thai ? "ตัวเลือกของวันนี้" : "Day options"} items={[
                { label: thai ? "แก้ไขวัน" : "Edit day", icon: Pencil, action: () => setEditor({ kind: "day", dayId: selectedDay.id }) },
                { label: thai ? "จัดการวันเดินทาง" : "Manage trip dates", icon: CalendarDays, action: () => setDatesOpen(true) },
                { label: thai ? "เพิ่มค่าใช้จ่ายของวันนี้" : "Add day cost", icon: Wallet, action: () => setEditor({ kind: "money", dayId: selectedDay.id }) },
              ]}>
                  <DropdownMenuItem disabled={orderSaving || selectedDayEntries.length < 2} onSelect={async () => {
                    if (await saveTimelineChange(() => sortDayByTime(trip.id, selectedDay.id), "Could not sort this day.")) {
                      setOrderDraft(null);
                      setTimelineAnnouncement(thai ? "เรียงตามเวลาแล้ว" : "Day sorted by time.");
                      router.refresh();
                    }
                  }}><Clock3 />{thai ? "เรียงตามเวลา" : "Sort by time"}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onSelect={() => confirmChange(
                    thai ? `ลบวันที่ ${formatDay(selectedDay.date, locale)} หรือไม่?` : `Delete ${formatDay(selectedDay.date, locale)}?`,
                    thai ? "จุดแวะและไฟล์แนบของจุดแวะจะถูกลบ การจองและค่าใช้จ่ายจะยังอยู่ โดยเก็บส่วนแบ่งเดิมไว้" : "This removes the day’s stops and their attachments. Bookings stay in Bookings, and costs keep their current shares in Budget.",
                    thai ? "ลบวัน" : "Delete day",
                    () => deleteDay(trip.id, selectedDay.id),
                  )}><Trash2 />{thai ? "ลบวัน" : "Delete day"}</DropdownMenuItem>
              </ItineraryOptions>
            </div>}
          </div>
          {trip.moneyEntries.some((entry) => entry.dayId === selectedDay.id && !entry.itemId && !entry.bookingId) && (
            <div className="day-costs">{renderTimelineCosts(trip.moneyEntries.filter((entry) => entry.dayId === selectedDay.id && !entry.itemId && !entry.bookingId))}</div>
          )}
          {selectedDayEntries.length ? <div className="timeline-list" aria-label="Itinerary timeline">
            {selectedDayEntries.map((entry, entryIndex) => {
              const item = entry.kind === "item" ? entry.item : null;
              const booking = entry.kind === "booking" ? entry.booking : null;
              const transport = item?.transportBookingId ? trip.bookings.find(({ id }) => id === item.transportBookingId) : undefined;
              const title = item?.title ?? booking?.title ?? "";
              const category = item?.category ?? booking?.kind ?? "OTHER";
              const Icon = categoryIcons[category] ?? Ticket;
              const transportModeName = item?.transportMode === "OTHER"
                ? item.transportModeOther || transportModeNames.OTHER
                : item?.transportMode ? transportModeNames[item.transportMode] ?? item.transportMode : null;
              const travelerIds = item ? attendanceForItem(item, selectedDay) : booking?.travelerIds ?? [];
              const people = attendees(travelerIds);
              const dayRoster = new Set(selectedDay.travelerIds);
              const outside = item?.attendanceMode === "SELECTED" ? people.filter((person) => !dayRoster.has(person.id)) : [];
              const time = timeForEntry(entry, selectedDay);
              const isBookingStart = booking?.startDate === selectedDay.date;
              const showsBookingDetails = booking && trip.days.find((day) => day.bookings.some(({ id }) => id === booking.id))?.id === selectedDay.id;
              const bookingEnd = booking?.status === "ACTIVE" && isBookingStart && booking.startDate !== booking.endDate
                ? formatDay(booking.endDate, locale, {
                  month: thai ? "long" : "short",
                  day: "numeric",
                  year: booking.startDate.slice(0, 4) !== booking.endDate.slice(0, 4) ? "numeric" : undefined,
                })
                : null;
              const imageUrl = item?.imageUrl ?? booking?.imageUrl ?? null;
              const documents = item?.attachments ?? (showsBookingDetails ? booking?.attachments : undefined) ?? [];
              const links = item?.links ?? booking?.links ?? [];
              const categoryLabel = thai ? thaiTimelineCategories[category] ?? categoryName(category) : categoryName(category);
              const showPeople = booking || item?.attendanceMode === "SELECTED";
              const editorItems = item ? [
                { label: thai ? "แก้ไขจุดแวะ" : "Edit stop", icon: Pencil, action: () => setEditor({ kind: "item", dayId: item.dayId, item }) },
                { label: thai ? "เพิ่มค่าใช้จ่าย" : "Add cost", icon: Plus, action: () => setEditor({ kind: "money", itemId: item.id }) },
                ...(trip.days.length > 1 ? [{
                  label: thai ? "ย้ายไปวันอื่น" : "Move to day", icon: CalendarDays,
                  action: () => { setNotice(""); setMoveStopDraft({ item, destination: "" }); },
                }] : []),
                { label: thai ? "คัดลอกจุดแวะ" : "Copy stop", icon: Copy, action: () => setEditor({
                  kind: "item",
                  dayId: item.dayId,
                  copy: true,
                  item: { ...item, imageUrl: null, attachments: [] },
                }) },
              ] : booking ? [
                { label: thai ? "แก้ไขการจอง" : "Edit booking", icon: Pencil, action: () => setEditor({ kind: "booking", booking }) },
                { label: thai ? "เพิ่มค่าใช้จ่าย" : "Add cost", icon: Plus, action: () => setEditor({ kind: "money", bookingId: booking.id }) },
                { label: thai ? "เปลี่ยนวันจอง" : "Move booking dates", icon: CalendarDays, action: () => openMoveDialog(booking) },
              ] : [];
              const linkedCosts = booking
                ? showsBookingDetails ? trip.moneyEntries.filter((cost) => cost.bookingId === booking.id) : []
                : item ? trip.moneyEntries.filter((cost) => cost.itemId === item.id) : [];
              const draggedIndex = dragPreview ? selectedDayEntries.findIndex(({ ref }) => ref === dragPreview.ref) : -1;
              const dropSide = dragPreview?.target?.kind === "entry" && dragPreview.target.id === entry.ref && draggedIndex !== entryIndex
                ? draggedIndex < entryIndex ? "after" : "before" : undefined;
              const location = item?.location ?? booking?.location;
              const googleMapsUrl = item?.googleMapsUrl ?? booking?.googleMapsUrl;
              return <article className="timeline-entry" id={`planner-entry-${entry.ref}`} tabIndex={-1} key={entry.ref} data-entry-ref={entry.ref} data-dragging={dragPreview?.ref === entry.ref || undefined} data-drop-side={dropSide}>
                <div className="timeline-time">{time}</div>
                <span className="timeline-marker" data-category={category} aria-hidden="true">
                  {booking ? <BookingIconGlyph icon={booking.icon} size={16} /> : item?.icon ? <BookingIconGlyph icon={item.icon} size={16} /> : <Icon size={16} />}
                </span>
                <h4 className="timeline-title">{title}</h4>
                {canEdit && <div className="timeline-entry-actions">
                  <Button variant="ghost" size="icon" className="drag-grip" type="button" aria-disabled={orderSaving}
                    aria-label={thai ? `ลากเพื่อจัดเรียง ${title} หรือใช้ปุ่มลูกศรเพื่อเลื่อน` : `Drag to reorder ${title}, or use the arrow keys to move.`} onPointerDown={(event) => {
                      if (timelineSaving.current || !event.isPrimary || event.button !== 0) return;
                      activePointer.current = { ref: entry.ref, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }} onPointerMove={previewDrop} onPointerUp={(event) => void onGripPointerUp(event, selectedDay)}
                    onPointerCancel={clearDrag} onLostPointerCapture={clearDrag} onKeyDown={(event) => {
                      if (event.key === "Escape") clearDrag();
                      if (event.key === "ArrowUp" && entryIndex > 0) { event.preventDefault(); void updateEntryOrder(selectedDay.id, entry.ref, entryIndex - 1); }
                      if (event.key === "ArrowDown" && entryIndex < selectedDayEntries.length - 1) { event.preventDefault(); void updateEntryOrder(selectedDay.id, entry.ref, entryIndex + 1); }
                    }}><GripVertical aria-hidden="true" /></Button>
                  <ItineraryOptions className="timeline-entry-menu" label={thai ? `ตัวเลือกของ ${title}` : `Actions for ${title}`} items={editorItems}>
                    <DropdownMenuItem disabled={orderSaving || entryIndex === 0} onSelect={() => void updateEntryOrder(selectedDay.id, entry.ref, entryIndex - 1)}><ArrowUp />{thai ? "เลื่อนขึ้น" : "Move up"}</DropdownMenuItem>
                    <DropdownMenuItem disabled={orderSaving || entryIndex === selectedDayEntries.length - 1} onSelect={() => void updateEntryOrder(selectedDay.id, entry.ref, entryIndex + 1)}><ArrowDown />{thai ? "เลื่อนลง" : "Move down"}</DropdownMenuItem>
                    {item && <><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive" onSelect={() => confirmChange(`Delete “${item.title}”?`, "Linked costs and payments stay in Budget.", "Delete stop", () => deleteItem(trip.id, item.id))}><Trash2 />{thai ? "ลบจุดแวะ" : "Delete stop"}</DropdownMenuItem></>}
                  </ItineraryOptions>
                </div>}
                <div className="timeline-entry-details">
                  <div className="timeline-meta">
                    {!(booking?.kind === "STAY" && bookingEnd) && <span className="timeline-category" data-category={category}>{transportModeName || categoryLabel}</span>}
                    {bookingEnd && booking && <span className="booking-continuation-note"><CalendarDays size={14} aria-hidden="true" />{bookingEndLabel(booking.kind, thai)} <time dateTime={booking.endDate}>{bookingEnd}</time></span>}
                    {(location || googleMapsUrl) && <p className="timeline-location"><MapPin size={14} aria-hidden="true" /><MapLink location={location ?? ""} googleMapsUrl={googleMapsUrl} locale={locale} /></p>}
                    {showPeople && people.length > 0 && <div className="timeline-people"><TravelerAvatarStack travelers={people} size="small" /></div>}
                  </div>
                  {item?.category === "TRANSPORT" && (item.origin || item.destination) ? <p className="timeline-location"><Route size={14} />{item.origin && <MapLink location={item.origin} locale={locale} />}{item.origin && item.destination && <ArrowRight size={13} aria-hidden="true" />}{item.destination && <MapLink location={item.destination} locale={locale} />}</p> : null}
                  {item && usesDetailedTiming(item) && <StopTimingDetails item={item} date={selectedDay.date} locale={locale} />}
                  {transport && <p className="timeline-location">
                    {transport.kind === "PASS" ? <Ticket size={14} /> : <CarFront size={14} />}
                    {transport.title}{transport.status === "CANCELLED" ? " · cancelled" : selectedDay.date < transport.startDate || selectedDay.date > transport.endDate ? " · outside booking dates" : ""}
                  </p>}
                  {renderTimelineCosts(linkedCosts, title)}
                  {booking?.status === "CANCELLED" && <p className="booking-cancelled-note">{thai ? "ยกเลิกการจองแล้ว" : "Cancelled booking"}</p>}
                  {outside.length > 0 && <p className="attendance-warning" role="status">
                    {thai ? "ไม่ได้อยู่ในรายชื่อของวันนี้" : "Outside the day’s group"}: {outside.map((person) => person.name).join(", ")}
                  </p>}
                  {(item?.notes || imageUrl || documents.length > 0 || links.length > 0) && <div className="timeline-materials">
                    {item?.notes && <p className="timeline-notes">{item.notes}</p>}
                    <TimelineResources attachments={documents} imageUrl={imageUrl} links={links} thai={thai} />
                  </div>}
                </div>
              </article>;
            })}
          </div> : <EmptyState className="day-empty-state" variant="centered" icon={MapPin}
            title={thai ? "วันนี้ยังไม่มีจุดแวะ" : "No stops yet"}
            description={canEdit ? (thai ? "เพิ่มสถานที่ ร้านอาหาร หรือกิจกรรมแรกของวันนี้" : "Add the first place, meal, or activity for this day.") : undefined}
            action={addStop} />}
        </> : <EmptyState className="planner-empty-day" variant="centered" icon={CalendarDays}
          title={thai ? "ยังไม่มีวันเดินทาง" : "No trip dates yet"}
          description={thai ? "เริ่มวางแผนด้วยการเพิ่มวันที่เดินทาง" : "Start planning by adding your trip dates."}
          action={canEdit && <Button onClick={(event) => openDates(event.currentTarget)}><Plus aria-hidden="true" />{thai ? "เพิ่มวันที่" : "Add dates"}</Button>} />}
      </TabsContent>

      <TabsContent value="travelers" className="planner-content traveler-content">
        <div className="section-heading-row section-heading-divider"><h2>{thai ? "ผู้ร่วมทริป" : "Travelers"}</h2>{canEdit && <Button onClick={(event) => openEditor(event.currentTarget, { kind: "traveler", dayId: selectedDayId ?? undefined })}><Plus aria-hidden="true" />{addTravelerLabel}</Button>}</div>
        <div className="roster-row" aria-label="Trip traveler roster">
          {trip.travelers.map((traveler) => {
            const content = <>
              <span className="traveler-avatar" aria-hidden="true" style={{ backgroundColor: traveler.color }}>{traveler.name.slice(0, 1).toUpperCase()}</span>
              <span className="roster-person-copy"><strong>{traveler.name}</strong>{traveler.email && <small>{traveler.email}</small>}</span>
            </>;
            return canEdit ? <Button key={traveler.id} type="button" variant="ghost" className="roster-person"
              aria-label={`${thai ? "แก้ไขผู้ร่วมทริป" : "Edit traveler"}: ${traveler.name}`}
              onClick={(event) => openEditor(event.currentTarget, { kind: "traveler", traveler })}>{content}<Pencil className="roster-edit-icon" aria-hidden="true" /></Button>
              : <div className="roster-person" key={traveler.id}>{content}</div>;
          })}
          {!hasTravelers && <EmptyState className="roster-empty-state" icon={Users} variant="centered" illustration="travelers"
            title={thai ? "ยังไม่มีผู้ร่วมทริป" : "No travelers yet"}
            description={thai ? "เพิ่มผู้ร่วมทริปเพื่อกำหนดว่าใครจะเดินทางในแต่ละวัน" : "Add people to set who’s joining each day."} />}
        </div>
        {hasTravelers && (trip.days.length ? <>
          <div className="attendance-section-heading"><h3>{thai ? "ผู้ร่วมทริปในแต่ละวัน" : "Travelers by day"}</h3></div>
          <div className="attendance-table-wrap"><table className="attendance-table">
            <thead><tr><th scope="col">{thai ? "ผู้ร่วมทริป" : "Traveler"}</th>{trip.days.map((day) => <th scope="col" key={day.id}>
              <span>{formatDay(day.date, locale, { weekday: "short" })}</span>
              <strong>{formatDay(day.date, locale, { month: "short", day: "numeric" })}</strong>
            </th>)}</tr></thead>
            <tbody>{trip.travelers.map((traveler) => <tr key={traveler.id}>
              <th scope="row"><span className="traveler-table-person"><span className="traveler-avatar" aria-hidden="true" style={{ backgroundColor: traveler.color }}>{traveler.name.slice(0, 1).toUpperCase()}</span>{traveler.name}</span></th>
              {trip.days.map((day) => {
                const isAttending = day.travelerIds.includes(traveler.id);
                return <td key={day.id}>
                  <span className="sr-only">{isAttending ? (thai ? "เข้าร่วม" : "Attending") : (thai ? "ไม่เข้าร่วม" : "Not attending")}</span>
                  {isAttending ? <Check className="attendance-present" size={16} aria-hidden="true" /> : <span aria-hidden="true">–</span>}
                </td>;
              })}
            </tr>)}</tbody>
            {canEdit && <tfoot><tr><th>{thai ? "แก้ไขผู้ร่วมทริป" : "Edit attendance"}</th>{trip.days.map((day) => <td key={day.id}>
              <Button type="button" variant="ghost" aria-label={`${thai ? "แก้ไขผู้ร่วมทริป" : "Edit attendance"} · ${formatDay(day.date, locale)}`} onClick={(event) => openAttendance(day, event.currentTarget)}>{thai ? "แก้ไข" : "Edit"}</Button>
            </td>)}</tr></tfoot>}
          </table></div>
          <div className="mobile-attendance-list">
            {trip.days.map((day) => {
              const roster = attendees(day.travelerIds);
              const date = formatDay(day.date, locale, { weekday: "short", month: "short", day: "numeric" });
              const content = <>
                <span className="attendance-day-label"><strong>{date}</strong><span>{thai ? `เข้าร่วม ${roster.length} จาก ${trip.travelers.length} คน` : `${roster.length} of ${trip.travelers.length} attending`}</span></span>
                {canEdit
                  ? <TravelerAvatarStack travelers={roster} size="small" maxVisible={3} />
                  : <span className="attendance-day-names">{roster.map(({ name }) => name).join(", ")}</span>}
              </>;
              return canEdit
                ? <Button key={day.id} type="button" variant="ghost" className="attendance-day-row" onClick={(event) => openAttendance(day, event.currentTarget)}>{content}<Pencil aria-hidden="true" /></Button>
                : <div key={day.id} className="attendance-day-row">{content}</div>;
            })}
          </div>
        </> : <EmptyState className="itinerary-empty-note" icon={CalendarDays}
          title={thai ? "ยังไม่มีวันเดินทาง" : "No trip dates yet"}
          description={thai ? "เพิ่มวันที่เพื่อเลือกผู้ร่วมทริปในแต่ละวัน" : "Add dates to choose travelers for each day."}
          action={canEdit && <Button variant="outline" onClick={(event) => openDates(event.currentTarget)}><Plus aria-hidden="true" />{thai ? "เพิ่มวันที่" : "Add dates"}</Button>} />)}
      </TabsContent>

      <TabsContent value="bookings" forceMount className="planner-content bookings-content">
        <div className="section-heading-row section-heading-divider"><h2>{thai ? "การจอง" : "Bookings"}</h2>{canEdit && <Button onClick={(event) => openEditor(event.currentTarget, { kind: "booking", bookingKind: "STAY" })}><Plus aria-hidden="true" /> Add booking</Button>}</div>
        {activeBookings.length ? <div className="booking-groups">
          {(["STAY", "RENTAL", "PASS"] as const).map((kind) => {
            const group = activeBookings.filter((booking) => booking.kind === kind);
            if (!group.length) return null;
            return <section className="booking-group" key={kind}><div className="booking-group-heading"><h3>{kind === "STAY" ? "Stays" : kind === "RENTAL" ? "Rentals" : "Tickets & passes"}</h3><span>{group.length}</span></div>
              <div className="booking-list">{group.map((booking) => {
                const span = daysBetween(booking.startDate, booking.endDate);
                const touched = span + 1;
                const names = booking.travelerIds.map((id) => trip.travelers.find((traveler) => traveler.id === id)).filter(Boolean) as TripRecord["travelers"];
                const costs = trip.moneyEntries.filter((entry) => entry.bookingId === booking.id);
                const rentalAgreementDays = kind === "RENTAL" ? booking.billableDays : null;
                const extraDetails = Boolean(booking.links.length || booking.attachments.length || booking.notes);
                const endpoints = kind === "STAY"
                  ? [thai ? "เช็กอิน" : "Check-in", thai ? "เช็กเอาต์" : "Check-out"]
                  : kind === "RENTAL"
                    ? [thai ? "รับรถ" : "Pickup", thai ? "คืนรถ" : "Return"]
                    : [thai ? "เริ่มใช้" : "Valid from", thai ? "ใช้ได้ถึง" : "Valid through"];
                const dates = [booking.startDate, booking.endDate];
                const times = [booking.startTime, booking.endTime];
                const duration = kind === "STAY"
                  ? thai ? `${span} คืน` : `${span} night${span === 1 ? "" : "s"}`
                  : kind === "PASS"
                    ? thai ? `${touched} วัน` : `${touched} day${touched === 1 ? "" : "s"}`
                    : null;

                return <article className="booking-row" id={`planner-booking-${booking.id}`} tabIndex={-1} key={booking.id}>
                  <div className="booking-row-header">
                    <div className="booking-row-identity">
                      {booking.imageUrl
                        ? <ImageFallback src={booking.imageUrl} alt="" className="booking-row-image" />
                        : <span className="booking-row-kind" data-kind={booking.kind}><BookingIconGlyph icon={booking.icon} size={18} /></span>}
                      <div className="booking-row-copy">
                        <h4>{canEdit ? (
                          <button className="booking-title-edit" type="button"
                            aria-label={`${thai ? "แก้ไขการจอง" : "Edit booking"}: ${booking.title}`}
                            onClick={(event) => openEditor(event.currentTarget, { kind: "booking", booking })}>
                            <span>{booking.title}</span><Pencil size={14} aria-hidden="true" />
                          </button>
                        ) : booking.title}</h4>
                        <div className="booking-row-meta">
                          <span className="booking-row-status">{thai ? "จองแล้ว" : "Booked"}</span>
                          {booking.vendor && <span className="booking-row-vendor">{booking.vendor}</span>}
                          {names.length > 0 && <span className="booking-row-people">
                            <span className="sr-only">{thai ? "ผู้ร่วมทริป" : "Travelers"}: </span>
                            <TravelerAvatarStack travelers={names} size="small" />
                          </span>}
                        </div>
                        {(booking.location || booking.googleMapsUrl) && <span className="booking-row-location"><MapPin size={13} aria-hidden="true" /><MapLink location={booking.location ?? ""} googleMapsUrl={booking.googleMapsUrl} locale={locale} /></span>}
                      </div>
                    </div>
                    {canEdit && <div className="booking-row-actions">
                      <ItineraryOptions className="booking-more" label={`More actions for ${booking.title}`}
                        items={[
                          { label: thai ? "เปลี่ยนวันจอง" : "Move dates", icon: CalendarDays, action: () => openMoveDialog(booking) },
                          ...(costs.length > 0 ? [{ label: thai ? "เพิ่มค่าใช้จ่าย" : "Add another cost", icon: Wallet, action: () => setEditor({ kind: "money", bookingId: booking.id }) }] : []),
                        ]}
                        dangerItem={{
                          label: "Cancel booking", icon: X,
                          action: () => confirmChange(`Cancel “${booking.title}”?`, "The booking will be marked cancelled across the trip. You can restore it from Bookings.", "Cancel booking", () => setBookingStatus(trip.id, booking.id, "CANCELLED")),
                        }} />
                    </div>}
                  </div>
                  <div className="booking-row-schedule">
                    <dl className={`booking-row-date-range${kind === "RENTAL" && rentalAgreementDays != null ? " booking-row-date-range-rental" : ""}`}>
                      {endpoints.map((label, index) => <div key={label}>
                        <dt className={duration && index === 1 ? "booking-row-date-label" : undefined}>
                          {label}
                          {duration && index === 1 && <> <span className="booking-row-duration">{duration}</span></>}
                        </dt>
                        <dd>
                          <time dateTime={dates[index]}>
                            {formatDay(dates[index], locale, { month: "short", day: "numeric" })}
                          </time>
                          {kind !== "PASS" && times[index] && <time className="booking-row-time" dateTime={times[index] ?? undefined}>{times[index]}</time>}
                        </dd>
                      </div>)}
                      {rentalAgreementDays != null && <div className="booking-row-agreement-item">
                        <dt>{thai ? "วันตามสัญญา" : "Agreed days"}</dt>
                        <dd className="booking-row-agreement">
                          <CalendarDays size={14} aria-hidden="true" />
                          <span>{thai ? `${rentalAgreementDays} วัน` : `${rentalAgreementDays} ${rentalAgreementDays === 1 ? "day" : "days"}`}</span>
                        </dd>
                      </div>}
                    </dl>
                  </div>
                  {canEdit && costs.length === 0 && <div className="booking-row-cost-action">
                    <Button type="button" variant="outline" onClick={(event) => openEditor(event.currentTarget, { kind: "money", bookingId: booking.id })}>
                      <Plus aria-hidden="true" />{thai ? "เพิ่มค่าใช้จ่าย" : "Add cost"}
                    </Button>
                  </div>}
                  {costs.length > 0 && <div className="booking-cost-summary">
                    {costs.map((cost) => {
                      const status = cost.scope === "REFERENCE" ? "REFERENCE" : cost.stage === "ESTIMATE" ? "ESTIMATE" : cost.paymentStatus;
                      const eligibleIds = cost.followsContext ? booking.travelerIds : cost.shares.map((share) => share.travelerId);
                      const eligibleNames = eligibleIds.map((id) => trip.travelers.find((traveler) => traveler.id === id)?.name).filter(Boolean);
                      const paidCents = cost.payments.reduce((sum, payment) => sum + toCents(payment.amount), 0);
                      const shareLabel = cost.scope === "REFERENCE" ? null
                        : eligibleNames.length ? eligibleNames.join(", ") : costWithoutSharesLabel(cost, locale);
                      const paidLabel = paidCents ? (thai ? `จ่ายแล้ว ${formatMoney(paidCents, cost.currency, locale)}` : `${formatMoney(paidCents, cost.currency, locale)} paid`) : null;
                      return <button className="booking-cost-summary-row" key={cost.id} type="button" disabled={!canEdit} aria-label={`${thai ? "แก้ไขค่าใช้จ่าย" : "Edit cost"}: ${cost.title}`} onClick={(event) => openEditor(event.currentTarget, { kind: "money", entry: cost })}>
                        <span><strong>{cost.title}</strong><small><span className={"cost-state cost-state--" + status.toLowerCase()}>{statusName(status)}</span>{shareLabel && <span>{shareLabel}</span>}{paidLabel && <span>{paidLabel}</span>}</small><strong className="booking-cost-amount">{formatMoney(toCents(cost.amount), cost.currency, locale)}</strong></span>
                      </button>;
                    })}
                  </div>}
                  {extraDetails && <details className="booking-row-extra">
                      <summary>Booking details <ChevronDown size={14} aria-hidden="true" /></summary>
                      {booking.links.length > 0 && <div className="booking-documents">{booking.links.map((link) => <a className="inline-action-link" key={link.id} href={link.url} target="_blank" rel="noreferrer"><span>{link.label}</span><ExternalLink size={13} aria-hidden="true" /></a>)}</div>}
                      {booking.attachments.length > 0 && <AttachedFiles attachments={booking.attachments} />}
                      {booking.notes && <p className="booking-notes">{booking.notes}</p>}
                    </details>}
                </article>;
              })}</div>
            </section>;
          })}
        </div> : <EmptyState className="bookings-empty" illustration="bookings" variant="centered" icon={Ticket}
          title="No bookings yet" description="Add a stay, rental or pass. It appears on every day it covers." />}
        {cancelledBookings.length > 0 && <details className="cancelled-bookings"><summary>Cancelled bookings <span>{cancelledBookings.length}</span><ChevronDown className="details-chevron" aria-hidden="true" /></summary><div>{cancelledBookings.map((booking) => <div className="cancelled-booking-row" id={`planner-booking-${booking.id}`} tabIndex={-1} key={booking.id}><span>{booking.title}</span>{canEdit && <button type="button" onClick={async () => { const result = await setBookingStatus(trip.id, booking.id, "ACTIVE"); if (!result.ok) setNotice(result.error ?? "Could not restore booking."); else router.refresh(); }}>Restore</button>}</div>)}</div></details>}
      </TabsContent>

      <TabsContent value="budget" forceMount className="planner-content budget-content">
        <PlannerBudget trip={trip} locale={locale} canEdit={canEdit} onEdit={openEditor} onViewSource={viewCostSource}
          onDelete={(id, title) => confirmChange("Delete “" + title + "”?", "This cost and its payment records will be removed from Budget.", "Delete cost", () => deleteMoneyEntry(trip.id, id))} />
      </TabsContent>

      </Tabs>

      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />

      <Dialog open={Boolean(dayAttendanceDraft)} onOpenChange={(open) => { if (!open && !busy) setDayAttendanceDraft(null); }}>
        <AppDialog title={thai ? "ใครร่วมทริปวันนี้" : "Who’s joining this day?"} icon={<Users />} description={attendanceDay && formatDay(attendanceDay.date, locale, { weekday: "long", month: "short", day: "numeric" })} closeLabel={thai ? "ปิด" : "Close"} closeDisabled={busy}>
          {dayAttendanceDraft && <>
            <div className="app-dialog-body">
              <div className="attendance-sheet-list">
              {trip.travelers.map((person) => <label className="check-row" key={person.id}>
                <Checkbox disabled={busy} checked={dayAttendanceDraft.ids.includes(person.id)} onCheckedChange={(checked) => {
                  const ids = checked === true ? [...dayAttendanceDraft.ids, person.id] : dayAttendanceDraft.ids.filter((id) => id !== person.id);
                  setDayAttendanceDraft({ ...dayAttendanceDraft, ids });
                }} />
                <span className="traveler-avatar" aria-hidden="true" style={{ backgroundColor: person.color }}>{person.name.slice(0, 1).toUpperCase()}</span>
                <span>{person.name}</span>
              </label>)}
              </div>
              {trip.travelers.length > 1 ? <button type="button" className="text-action" disabled={busy} onClick={() => {
                const ids = dayAttendanceDraft.ids.length === trip.travelers.length ? [] : trip.travelers.map(({ id }) => id);
                setDayAttendanceDraft({ ...dayAttendanceDraft, ids });
              }}>{dayAttendanceDraft.ids.length === trip.travelers.length ? (thai ? "ล้างทั้งหมด" : "Clear all") : (thai ? "เลือกทั้งหมด" : "Select all")}</button>
                : trip.travelers.length === 0 && <Button variant="outline" onClick={() => { setDayAttendanceDraft(null); setEditor({ kind: "traveler", dayId: dayAttendanceDraft.dayId }); }}>{addTravelerLabel}</Button>}
              {trip.days.length > 1 && <details className="editor-group attendance-copy-days">
                <summary><CalendarDays size={17} aria-hidden="true" />{thai ? "ใช้รายชื่อนี้กับวันอื่นด้วย" : "Apply to other days"}<ChevronDown className="details-chevron" aria-hidden="true" /></summary>
                <p className="field-hint">{thai ? "รายชื่อนี้จะแทนรายชื่อเดิมในวันที่เลือก" : "This replaces attendance on the days you select."}</p>
                <Button type="button" variant="ghost" className="text-action" disabled={busy} onClick={() => {
                  const allSelected = dayAttendanceDraft.extraDayIds.length === trip.days.length - 1;
                  const extraDayIds = allSelected ? [] : trip.days.filter(({ id }) => id !== dayAttendanceDraft.dayId).map(({ id }) => id);
                  setDayAttendanceDraft({ ...dayAttendanceDraft, extraDayIds });
                }}>{dayAttendanceDraft.extraDayIds.length === trip.days.length - 1
                  ? (thai ? "ล้างวันที่เลือก" : "Clear days")
                  : (thai ? "เลือกวันอื่นทั้งหมด" : "Select all other days")}</Button>
                {trip.days.filter(({ id }) => id !== dayAttendanceDraft.dayId).map((day) => <label className="check-row" key={day.id}>
                  <Checkbox disabled={busy} checked={dayAttendanceDraft.extraDayIds.includes(day.id)} onCheckedChange={(checked) => {
                    const extraDayIds = checked === true ? [...dayAttendanceDraft.extraDayIds, day.id] : dayAttendanceDraft.extraDayIds.filter((id) => id !== day.id);
                    setDayAttendanceDraft({ ...dayAttendanceDraft, extraDayIds });
                  }} />
                  <span>{formatDay(day.date, locale, { weekday: "short", month: "short", day: "numeric" })}{day.title && ` · ${day.title}`}</span>
                </label>)}
              </details>}
              {notice && <p className="editor-message" role="alert">{notice}</p>}
            </div>
            <div className="app-dialog-footer">
              <DialogClose asChild><Button variant="outline" disabled={busy}>{thai ? "ยกเลิก" : "Cancel"}</Button></DialogClose>
              <Button disabled={busy} onClick={async () => {
                const day = trip.days.find(({ id }) => id === dayAttendanceDraft.dayId);
                if (!day) return;
                setBusy(true);
                setNotice("");
                try {
                  const { extraDayIds, ids } = dayAttendanceDraft;
                  const result = await saveAttendance(trip.id, [day.id, ...extraDayIds], ids);
                  if (result.ok) {
                    setDayAttendanceDraft(null);
                    router.refresh();
                  } else setNotice(result.error ?? "Could not save attendance.");
                } catch {
                  setNotice("Could not save attendance. Try again.");
                } finally {
                  setBusy(false);
                }
              }}>{busy ? (thai ? "กำลังบันทึก…" : "Saving…") : dayAttendanceDraft.extraDayIds.length > 0
                ? (thai ? `บันทึก ${dayAttendanceDraft.extraDayIds.length + 1} วัน` : `Save ${dayAttendanceDraft.extraDayIds.length + 1} days`)
                : (thai ? "บันทึก" : "Save")}</Button>
            </div>
          </>}
        </AppDialog>
      </Dialog>

      <Dialog open={Boolean(moveStopDraft)} onOpenChange={(open) => { if (!open && !orderSaving) setMoveStopDraft(null); }}>
        <AppDialog title="Move stop" icon={<MapPin />} description={moveStopDraft?.item.title} closeDisabled={orderSaving}>
          {moveStopDraft && <>
            <div className="app-dialog-body move-stop-body">
              <label className="planner-field" htmlFor="move-stop-day">Destination day</label>
              <Select disabled={orderSaving} value={moveStopDraft.destination} onValueChange={(destination) => setMoveStopDraft({ ...moveStopDraft, destination })}>
                <SelectTrigger id="move-stop-day"><SelectValue placeholder="Choose a day" /></SelectTrigger>
                <SelectContent>{trip.days.filter(({ id }) => id !== moveStopDraft.item.dayId).map((day) =>
                  <SelectItem key={day.id} value={day.id}>{formatDay(day.date, locale)}{day.title ? ` · ${day.title}` : ""}</SelectItem>)}</SelectContent>
              </Select>
              {notice && <p className="editor-message" role="alert">{notice}</p>}
            </div>
            <div className="app-dialog-footer">
              <DialogClose asChild><Button type="button" variant="outline" disabled={orderSaving}>Cancel</Button></DialogClose>
              <Button type="button" disabled={!moveStopDraft.destination || orderSaving} onClick={() => void moveStop(moveStopDraft.item.id, moveStopDraft.destination)}>{orderSaving ? "Moving…" : "Move stop"}</Button>
            </div>
          </>}
        </AppDialog>
      </Dialog>

      {jsonOpen && <PlanJsonEditor trip={trip} onClose={() => setJsonOpen(false)} />}

      <PlannerEditor trip={trip} locale={locale} editor={editor} selectedDayId={selectedDayId} canEdit={canEdit} onClose={() => setEditor(null)} onSaved={refreshAfterSave} />

      {datesOpen && <TripDatesDialog tripId={trip.id} days={trip.days} locale={locale} onClose={() => setDatesOpen(false)} onSaved={(dayId) => {
        setSelectedDayId(dayId);
        setDatesOpen(false);
        router.refresh();
      }} />}

      <Dialog open={Boolean(moveBookingId)} onOpenChange={(open) => { if (!open && !busy) { setMoveBookingId(null); setMoveMissingDates(null); setMoveError(""); } }}>
        <AppDialog title="Move booking dates" icon={<CalendarRange />}
          description={trip.bookings.find(({ id }) => id === moveBookingId)?.title} closeDisabled={busy}>
          {(() => {
            const booking = trip.bookings.find((entry) => entry.id === moveBookingId);
            if (!booking) return null;
            const shiftedEnd = moveStartDate ? addCalendarDays(moveStartDate, daysBetween(booking.startDate, booking.endDate)) : booking.endDate;
            return <>
              <div className="app-dialog-body move-booking-body">
              <label className="planner-field"><span>New start date</span><Input type="date" value={moveStartDate} disabled={busy} onChange={(event) => { setMoveStartDate(event.target.value); setMoveMissingDates(null); setMoveError(""); }} /></label>
              <div className="move-preview"><span>New end date</span><strong>{shiftedEnd ? formatDay(shiftedEnd, locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "Choose a start date"}</strong></div>
              {moveMissingDates && <div className="confirmation-panel"><strong>This move adds {moveMissingDates.length} day{moveMissingDates.length === 1 ? "" : "s"} to the trip.</strong><span>{moveMissingDates.map((date) => formatDay(date, locale, { month: "short", day: "numeric", year: "numeric" })).join(" · ")}</span></div>}
              {moveError && <p className="editor-message" role="alert">{moveError}</p>}
              </div>
              <div className="app-dialog-footer"><DialogClose asChild><Button type="button" variant="outline" disabled={busy}>Cancel</Button></DialogClose><Button type="button" disabled={busy || !moveStartDate} onClick={() => void submitBookingMove(Boolean(moveMissingDates))}>{busy ? "Moving…" : moveMissingDates ? "Add days and move" : "Move booking"}</Button></div>
            </>;
          })()}
        </AppDialog>
      </Dialog>
    </main>
  );
}
