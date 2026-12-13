"use client";

import { estimatedRentalDays, rentalEndpoints } from "@/lib/rental-booking";
import { googleMapsDrivingDirectionsUrl } from "@/lib/drive-planning";
import { getMessages, translate } from "@/lib/messages";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
  ArrowUp, ArrowDown, ExternalLink, BedDouble, CalendarDays, CalendarRange,
  ArrowRight, CarFront, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Copy, FileJson, GripVertical,
  FileDown, MapPin, MessageSquareText, Pencil, Plus, Route, Ticket, Trash2, Users, Utensils, Wallet, X,
} from "lucide-react";
import { BookingIconGlyph } from "@/components/booking-icon";
import { DriveSummary } from "@/components/drive-summary";
import { MapLink } from "@/components/map-link";
import { TravelerAvatarStack } from "@/components/traveler-avatar-stack";
import { ConfirmDialog, type Confirmation } from "@/components/ui/confirm-dialog";
import { AppDialog } from "@/components/ui/app-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuTrigger, OverflowMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast";
import { AttachedFiles, TimelineResources } from "@/components/file-attachments-field";
import { EmptyState } from "@/components/ui/empty-state";
import { addCalendarDays, dayOffset, formatTripRange } from "@/lib/trip-dates";
import { stopDurationMinutes } from "@/lib/stop-timing";
import { deleteDay, deleteMoneyEntry, deleteItem, deleteTrip, moveBooking, moveItemToDay, reorderDayEntry, saveAttendance, setBookingStatus, sortDayByTime } from "./actions";
import { TripExport } from "@/components/trip-export";
import type { TripShareMember } from "@/components/trip-sharing-dialog";
import { PlanJsonEditor } from "./plan-json-editor";
import { AiPlanner, AiPlannerButton } from "./ai-planner";
import { PlannerBudget } from "./planner-budget";
import { StayRooms } from "./stay-rooms";
import { SplitPlanOverview } from "./split-plan-overview";
import { bookingCostTarget, costDisplayStatus, costWithoutSharesLabel, formatAmount, formatMoney, statusName, stayRoomCostTitle, toCents } from "./planner-money";
import { PlannerEditor } from "./planner-editor";
import { TripDatesDialog } from "./trip-dates-dialog";
import { MotionBoundary } from "@/components/motion-boundary";
import { localizeUserMessage } from "@/lib/localize-message";
import { firstPhotoUrl } from "@/lib/resource-urls";
import type { BookingRecord, DayRecord, EditorState, ItemRecord, MoneyEntryRecord, TripRecord } from "./types";

type Props = {
  trip: TripRecord;
  canEdit: boolean;
  canManage: boolean;
  locale: string;
  sharing: { ownerName: string; shares: TripShareMember[] } | null;
};

type TimelineEntry =
  | { ref: string; kind: "item"; position: number; item: ItemRecord }
  | { ref: string; kind: "booking"; position: number; booking: BookingRecord };

const tabs = [
  { id: "itinerary", icon: Route },
  { id: "travelers", icon: Users },
  { id: "bookings", icon: Ticket },
  { id: "budget", icon: Wallet },
] as const;

type PlannerTab = (typeof tabs)[number]["id"];

type AddItemChoice = { kind: "item" } | { kind: "travel" } | { kind: "booking"; bookingKind: "STAY" | "RENTAL" | "PASS" };

function ParticipantCount({ label, heading, people }: {
  label: string;
  heading: string;
  people: TripRecord["travelers"];
}) {
  if (!people.length) return <span>{label}</span>;

  return <Popover>
    <PopoverTrigger asChild>
      <button type="button" className="participant-count">{label}<ChevronDown size={12} aria-hidden="true" /></button>
    </PopoverTrigger>
    <PopoverContent className="participant-list" align="start" aria-label={heading}>
      <p>{heading}</p>
      <ul>{people.map(({ id, name }) => <li key={id}>{name}</li>)}</ul>
    </PopoverContent>
  </Popover>;
}

function DayPlanCheck({ items, locale, onFix }: {
  items: Array<{ item: ItemRecord; entryIndex: number }>;
  locale: string;
  onFix: (item: ItemRecord, entryIndex: number) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const countLabel = translate(locale, "plannerClient", items.length === 1 ? "placesToAddOne" : "placesToAddMany", { count: items.length });

  return <div className="day-plan-check">
    <span className="day-plan-check-summary"><MapPin aria-hidden="true" />{countLabel}</span>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="day-plan-check-trigger">{translate(locale, "plannerClient", "review")}</Button>
      </PopoverTrigger>
      <PopoverContent className="day-plan-check-content" align="end" aria-label={translate(locale, "plannerClient", "stopsWithoutPlace")}>
        <h4>{translate(locale, "plannerClient", "stopsWithoutPlace")}</h4>
        <ul>{items.map(({ item, entryIndex }) => <li key={item.id}>
          <Button type="button" variant="ghost" className="day-plan-check-item"
            aria-label={translate(locale, "plannerClient", "addPlaceToTitle", { title: item.title })}
            onClick={() => { setOpen(false); onFix(item, entryIndex); }}>
            <span className="day-plan-check-title">{item.title}</span>
            <span className="day-plan-check-add"><Plus aria-hidden="true" />{translate(locale, "plannerClient", "addPlace")}</span>
          </Button>
        </li>)}</ul>
      </PopoverContent>
    </Popover>
  </div>;
}

function AddPlannerItem({
  locale,
  label,
  includePlace = true,
  className,
  onChoose,
}: {
  locale: string;
  label: string;
  includePlace?: boolean;
  className?: string;
  onChoose: (trigger: HTMLButtonElement, choice: AddItemChoice) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const thai = locale === "th";
  const choose = (choice: AddItemChoice) => {
    if (triggerRef.current) onChoose(triggerRef.current, choice);
  };

  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button ref={triggerRef} type="button" className={className} aria-haspopup="menu">
        <Plus aria-hidden="true" />{label}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="add-item-menu">
      {includePlace && <>
        <DropdownMenuItem onSelect={() => choose({ kind: "item" })}><MapPin aria-hidden="true" />{translate(thai, "plannerClient", "placeOrActivity")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => choose({ kind: "travel" })}><Route aria-hidden="true" />{translate(thai, "plannerClient", "addTravel")}</DropdownMenuItem>
        <DropdownMenuSeparator />
      </>}
      <DropdownMenuItem onSelect={() => choose({ kind: "booking", bookingKind: "STAY" })}><BedDouble aria-hidden="true" />{translate(thai, "plannerClient", "stayBooking")}</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => choose({ kind: "booking", bookingKind: "RENTAL" })}><CarFront aria-hidden="true" />{translate(thai, "plannerClient", "rentalBooking")}</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => choose({ kind: "booking", bookingKind: "PASS" })}><Ticket aria-hidden="true" />{translate(thai, "plannerClient", "ticketOrPass")}</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}

const categoryIcons: Record<string, typeof Ticket> = {
  ACTIVITY: Ticket, ATTRACTION: MapPin, FOOD: Utensils, TRANSPORT: Route, NOTE: CalendarDays, OTHER: MapPin,
  STAY: BedDouble, RENTAL: CarFront,
  PASS: Ticket,
};

function daysBetween(from: string, to: string) {
  return dayOffset(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`));
}

function formatDay(key: string, locale: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  const date = new Date(`${key}T00:00:00Z`);
  const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  if (locale !== "th" || options.weekday !== "short") return formatter.format(date);
  // ICU versions differ on whether Thai short weekdays use initials or names.
  const weekdays = getMessages(locale).copy.plannerClient.weekdaysShort;
  return formatter.formatToParts(date).map(({ type, value }) => type === "weekday" ? weekdays[date.getUTCDay()] : value).join("");
}

function deviceDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function bookingEndLabel(kind: BookingRecord["kind"], thai: boolean) {
  if (kind === "STAY") return translate(thai, "plannerClient", "checkout");
  if (kind === "RENTAL") return translate(thai, "plannerClient", "return");
  return translate(thai, "plannerClient", "validThrough");
}

function categoryName(value: string, locale: string) {
  const categories = getMessages(locale).copy.plannerOptions.categories as Record<string, string>;
  return categories[value] ?? value;
}

function usesDetailedTiming(item: ItemRecord) {
  return Boolean(item.endDayOffset || item.startTimeZone || item.endTimeZone);
}

function formatElapsed(minutes: number, locale: string) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  const parts = [
    hours ? translate(locale, "plannerClient", "hourShort", { count: hours }) : "",
    remainder ? translate(locale, "plannerClient", "minuteShort", { count: remainder }) : "",
  ].filter(Boolean);
  return parts.join(" ") || translate(locale, "plannerClient", "zeroMinutes");
}

function StopTimingDetails({ item, date, locale }: { item: ItemRecord; date: string; locale: string }) {
  const isTransport = item.category === "TRANSPORT";
  const endDate = addCalendarDays(date, item.endDayOffset);
  const duration = stopDurationMinutes(date, item);
  const endpoint = (day: string, time: string | null, zone: string | null) => [
    formatDay(day, locale, { month: "short", day: "numeric" }), time, zone?.replaceAll("_", " "),
  ].filter(Boolean).join(", ");
  return <dl className="stop-timing-details">
    <div><dt>{isTransport ? (translate(locale === "th", "plannerClient", "departure")) : (translate(locale === "th", "plannerClient", "starts"))}</dt><dd>{endpoint(date, item.startTime, item.startTimeZone)}</dd></div>
    {(item.endTime || item.endDayOffset || item.endTimeZone) ? <div><dt>{isTransport ? (translate(locale === "th", "plannerClient", "arrival")) : (translate(locale === "th", "plannerClient", "ends"))}</dt><dd>{endpoint(endDate, item.endTime, item.endTimeZone)}</dd></div> : null}
    {duration !== null && <div><dt>{translate(locale === "th", "plannerClient", "elapsedTime")}</dt><dd>{formatElapsed(duration, locale)}</dd></div>}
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

function DayStrip({ days, selectedId, todayId, onSelect, onAdd, canEdit, locale, dropDay, visible }: {
  days: DayRecord[]; selectedId: string | null; todayId: string | null; onSelect: (id: string) => void; onAdd: (trigger: HTMLButtonElement) => void; canEdit: boolean; locale: string; dropDay?: string; visible: boolean;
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
  const compactDate = formatDay(days[index].date, locale, { weekday: "short", month: "short", day: "numeric" });
  const jumpLabel = translate(thai, "plannerClient", "chooseDay");
  const todayLabel = translate(thai, "plannerClient", "today");
  return <div className="day-strip-wrap" data-short-trip={days.length <= 3 || undefined} data-single-day={days.length === 1 || undefined}>
    <div ref={strip} className="day-strip" role="group" aria-label={translate(thai, "plannerClient", "tripDays")}>
      {days.map((day, index) => {
        const date = formatDay(day.date, locale, { month: "short", day: "numeric" });
        const dayLabel = translate(thai, "plannerClient", "dayIndex1", { "index1": index + 1 });
        const isToday = day.id === todayId;
        return <button className={`day-tab${day.id === selectedId ? " is-selected" : ""}`} type="button"
          aria-label={`${dayLabel}, ${date}${isToday ? `, ${todayLabel}` : ""}`} aria-current={isToday ? "date" : undefined}
          aria-pressed={day.id === selectedId} data-drop-day={day.id} data-drag-over={dropDay === day.id || undefined}
          data-today={isToday || undefined} key={day.id} onClick={() => onSelect(day.id)}>
          <span className="day-tab-copy"><span className="day-tab-labels"><span>{dayLabel}</span>{isToday && <span className="day-tab-today">{todayLabel}</span>}</span><strong>{date}</strong></span>
        </button>;
      })}
    </div>
    <div className="day-strip-actions">
      {days.length > 1 && <>
        <Button variant="ghost" size="icon" className="day-step" type="button" aria-label={translate(thai, "plannerClient", "previousDay")}
          disabled={index === 0} onClick={() => onSelect(days[index - 1].id)}><ChevronLeft aria-hidden="true" /></Button>
        <Select value={selectedId ?? undefined} onValueChange={onSelect}>
        <SelectTrigger className="day-jump-trigger" aria-label={`${jumpLabel}: ${currentDate}${selectedId === todayId ? `, ${todayLabel}` : ""}`} title={jumpLabel}>
          <CalendarDays className="day-jump-icon" size={18} aria-hidden="true" />
          <span className="day-jump-label">{compactDate}</span>
          {selectedId === todayId && <span className="day-jump-today">{todayLabel}</span>}
        </SelectTrigger>
        <SelectContent className="day-jump-content" fitContent>
          {days.map((day, index) => <SelectItem key={day.id} value={day.id}>
            <span className="day-jump-option">
              <strong>{translate(thai, "plannerClient", "dayIndex1", { "index1": index + 1 })}</strong>
              <span>{formatDay(day.date, locale)}{day.title && ` · ${day.title}`}</span>
              {day.id === todayId && <small className="day-jump-today">{todayLabel}</small>}
            </span>
          </SelectItem>)}
        </SelectContent>
        </Select>
        <Button variant="ghost" size="icon" className="day-step" type="button" aria-label={translate(thai, "plannerClient", "nextDay")}
          disabled={index === days.length - 1} onClick={() => onSelect(days[index + 1].id)}><ChevronRight aria-hidden="true" /></Button>
        {todayId && selectedId !== todayId && <Button type="button" variant="ghost" size="sm" className="day-today-shortcut"
          onClick={() => onSelect(todayId)}>{todayLabel}</Button>}
      </>}
      {canEdit && <Button variant="ghost" className="day-add-tab" type="button"
        onClick={(event) => onAdd(event.currentTarget)}>
        <Plus aria-hidden="true" />{translate(thai, "plannerClient", "addDates")}
      </Button>}
    </div>
  </div>;
}

type PlannerMenuAction = { label: string; icon: typeof Ticket; action: (trigger: HTMLButtonElement) => void };

function ItineraryOptions({ label, className, items, children, dangerItem, showLabel = false }: {
  label: string;
  className?: string;
  items: PlannerMenuAction[];
  children?: ReactNode;
  dangerItem?: PlannerMenuAction;
  showLabel?: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const pendingAction = useRef<PlannerMenuAction["action"] | null>(null);
  return <DropdownMenu>
    <OverflowMenuTrigger ref={trigger} label={label} className={className} showLabel={showLabel} />
    <DropdownMenuContent align="end" aria-label={label} onCloseAutoFocus={(event) => {
      const action = pendingAction.current;
      const button = trigger.current;
      pendingAction.current = null;
      if (!action || !button) return;
      event.preventDefault();
      button.focus({ preventScroll: true });
      action(button);
    }}>
      {items.map(({ label: itemLabel, icon: Icon, action }) => (
        <DropdownMenuItem key={itemLabel} onSelect={() => { pendingAction.current = action; }}>
          <Icon aria-hidden="true" />{itemLabel}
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

export function PlannerClient({ trip, canEdit, canManage, locale, sharing }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const routeTripId = pathname.split("/")[2];
  const switchingTrip = Boolean(routeTripId && routeTripId !== trip.id);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PlannerTab>("itinerary");
  const tabsRoot = useRef<HTMLDivElement>(null);
  const tabsList = useRef<HTMLDivElement>(null);
  const tabScrollOffsets = useRef<Partial<Record<PlannerTab, number>>>({});
  const pendingTabOffset = useRef<number | null>(null);
  const [requestedDayId, setSelectedDayId] = useState<string | null>(trip.days[0]?.id ?? null);
  const [todayDayId, setTodayDayId] = useState<string | null>(null);
  const initializedTripId = useRef<string | null>(null);
  const previousTodayDayId = useRef<string | null>(null);
  const followToday = useRef(true);
  const [travelerFilter, setTravelerFilter] = useState("all");
  const [sourceTarget, setSourceTarget] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [datesOpen, setDatesOpen] = useState(false);
  const [dayAttendanceDraft, setDayAttendanceDraft] = useState<{ dayId: string; ids: string[]; extraDayIds: string[] } | null>(null);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [moveBookingId, setMoveBookingId] = useState<string | null>(null);
  const [moveStartDate, setMoveStartDate] = useState("");
  const [moveMissingDates, setMoveMissingDates] = useState<string[] | null>(null);
  const activePointer = useRef<{ ref: string; pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const dragFrame = useRef<number | null>(null);
  const dragPoint = useRef<{ x: number; y: number } | null>(null);
  const [dragPreview, setDragPreview] = useState<{ ref: string; target: DropTarget | null } | null>(null);
  const [orderDraft, setOrderDraft] = useState<{ trip: TripRecord; dayId: string; refs: string[] } | null>(null);
  const [orderSaving, setOrderSaving] = useState(false);
  const [moveStopDraft, setMoveStopDraft] = useState<{ item: ItemRecord; destination: string } | null>(null);
  const timelineSaving = useRef(false);
  const toast = useToast();

  useEffect(() => {
    function syncToday() {
      const todayDate = deviceDateKey(new Date());
      const today = trip.days.find(({ date }) => date === todayDate);
      const nextTodayId = today?.id ?? null;
      setTodayDayId(nextTodayId);

      if (initializedTripId.current !== trip.id) {
        initializedTripId.current = trip.id;
        followToday.current = true;
        setSelectedDayId(today?.id ?? trip.days[0]?.id ?? null);
      } else if (previousTodayDayId.current !== nextTodayId && nextTodayId && followToday.current) {
        setSelectedDayId(nextTodayId);
      }

      previousTodayDayId.current = nextTodayId;
    }

    syncToday();
    const timer = window.setInterval(syncToday, 60_000);
    return () => window.clearInterval(timer);
  }, [trip.id, trip.days]);

  useEffect(() => () => {
    if (dragFrame.current !== null) cancelAnimationFrame(dragFrame.current);
  }, []);

  const selectedDay = trip.days.find((day) => day.id === requestedDayId) ?? trip.days[0] ?? null;
  const selectedDayId = selectedDay?.id ?? null;
  const attendanceDay = trip.days.find(({ id }) => id === dayAttendanceDraft?.dayId);
  const thai = locale === "th";
  const hasTravelers = trip.travelers.length > 0;
  const hasTripOverviewContent = Boolean(trip.coverImageUrl || trip.attachments.length > 0);
  const optionLabels = getMessages(locale).copy.plannerOptions;
  const transportModeLabels: Readonly<Record<string, string>> = optionLabels.transportModes;
  const addTravelerLabel = translate(thai, "plannerClient", "addTraveler");
  const chooseTravelersLabel = translate(thai, "plannerClient", "chooseTravelers");
  const dayTravelers = selectedDay ? attendees(selectedDay.travelerIds) : [];
  const dayTravelerCount = participantLabel(dayTravelers.length);
  const tripTravelerCount = participantLabel(trip.travelers.length);
  const travelersHeading = translate(locale, "plannerClient", "travelers");
  const guestsHeading = translate(locale, "plannerClient", "bookingGuests");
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
  const dayDrives = selectedDayEntries.flatMap((entry) => entry.kind === "item" && entry.item.category === "TRANSPORT" && entry.item.transportMode === "CAR" ? [entry.item] : []);
  const driveTotalMinutes = dayDrives.reduce((total, item) => total + (item.driveDurationMinutes ?? 0), 0);
  const driveTotalDistance = dayDrives.reduce((total, item) => total + (item.driveDistanceKm ?? 0), 0);
  const driveTotalBuffer = dayDrives.reduce((total, item) => total + (item.driveBufferMinutes ?? 0), 0);
  const hasDriveSummary = dayDrives.some((item) => item.driveDurationMinutes !== null || item.driveDistanceKm !== null || item.driveBufferMinutes !== null);
  const filterId = trip.travelers.some(({ id }) => id === travelerFilter) ? travelerFilter : "all";
  const matchesTraveler = (entry: TimelineEntry) => {
    if (filterId === "all" || !selectedDay) return true;
    if (entry.kind === "item") return attendanceForItem(entry.item, selectedDay).includes(filterId);
    if (entry.booking.travelerIds.includes(filterId)) return true;
    return Boolean(entry.booking.rooms?.some((room) => room.travelerIds.includes(filterId) &&
      selectedDay.date >= (room.startDate ?? entry.booking.startDate) &&
      selectedDay.date <= (room.endDate ?? entry.booking.endDate)));
  };
  const placesToAdd = selectedDayEntries.flatMap((entry, entryIndex) =>
    entry.kind === "item" && entry.item.category !== "TRANSPORT" && matchesTraveler(entry)
      && !entry.item.location?.trim() && !entry.item.googleMapsUrl?.trim()
      ? [{ item: entry.item, entryIndex }]
      : [],
  );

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

  function transitionToTab(tab: PlannerTab) {
    startTransition(() => setActiveTab(tab));
  }

  function selectDay(dayId: string | null) {
    followToday.current = dayId === todayDayId;
    startTransition(() => setSelectedDayId(dayId));
  }

  function changeTab(value: string) {
    const nextTab = value as PlannerTab;
    if (nextTab === activeTab) return;
    const scrolledToPanel = rememberTabScroll();
    pendingTabOffset.current = usesBottomTabs()
      ? tabScrollOffsets.current[nextTab] ?? (scrolledToPanel ? -12 : null)
      : null;
    setSourceTarget(null);
    transitionToTab(nextTab);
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
    const targetTab = sourceTarget.startsWith("planner-booking-") ? "bookings" : "itinerary";
    if (activeTab !== targetTab) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(sourceTarget);
      if (!target) return;
      setSourceTarget(null);
      const disclosure = target.closest("details");
      if (disclosure) disclosure.open = true;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest" });
    });

    return () => cancelAnimationFrame(frame);
  }, [activeTab, selectedDayId, sourceTarget]);

  function arrivalLocationAfterEntry(entry: TimelineEntry, day: DayRecord) {
    if (entry.kind === "item") {
      if (entry.item.category === "TRANSPORT") {
        return entry.item.destination || entry.item.location || "";
      }
      return entry.item.location ?? "";
    }
    const booking = entry.booking;
    if (booking.kind === "RENTAL" && day.date === booking.endDate) {
      return booking.returnLocation || booking.location || "";
    }
    if (booking.kind === "RENTAL" && day.date !== booking.startDate) return "";
    return booking.location ?? "";
  }

  function departureLocationBeforeEntry(entry: TimelineEntry, day: DayRecord) {
    if (entry.kind === "item") {
      if (entry.item.category === "TRANSPORT") {
        return entry.item.origin || entry.item.location || "";
      }
      return entry.item.location ?? "";
    }
    const booking = entry.booking;
    if (booking.kind === "RENTAL" && day.date === booking.startDate) {
      return booking.location ?? "";
    }
    if (booking.kind === "RENTAL" && day.date === booking.endDate) {
      return booking.returnLocation || booking.location || "";
    }
    if (booking.kind === "RENTAL") return "";
    return booking.location ?? "";
  }

  function dayOffsetFrom(day: DayRecord, date: string) {
    const dayStart = Date.parse(`${day.date}T12:00:00Z`);
    const targetStart = Date.parse(`${date}T12:00:00Z`);
    return Number.isFinite(dayStart) && Number.isFinite(targetStart)
      ? Math.round((targetStart - dayStart) / 86_400_000)
      : 0;
  }

  function scheduledStartForEntry(entry: TimelineEntry, day: DayRecord) {
    if (entry.kind === "item") {
      const { item } = entry;
      if (item.startTime) return { time: item.startTime, dayOffset: 0, timeZone: item.startTimeZone };
      if (item.endTime) return { time: item.endTime, dayOffset: item.endDayOffset, timeZone: item.endTimeZone };
      return null;
    }
    const booking = entry.booking;
    if (day.date === booking.startDate) {
      const time = booking.startTime ?? (booking.startDate === booking.endDate ? booking.endTime : null);
      return time ? { time, dayOffset: 0, timeZone: null } : null;
    }
    if (day.date === booking.endDate && booking.endTime) {
      return { time: booking.endTime, dayOffset: dayOffsetFrom(day, booking.endDate), timeZone: null };
    }
    return null;
  }

  function nextDriveDestinationAfter(entryIndex: number, day: DayRecord) {
    const next = selectedDayEntries.slice(entryIndex + 1)
      .find((candidate) => matchesTraveler(candidate) && departureLocationBeforeEntry(candidate, day).trim());
    return next ? departureLocationBeforeEntry(next, day) : "";
  }

  function driveArrivalTargetAfter(entryIndex: number, day: DayRecord) {
    const next = selectedDayEntries.slice(entryIndex + 1).filter(matchesTraveler)
      .map((entry) => ({ entry, schedule: scheduledStartForEntry(entry, day) }))
      .find(({ schedule }) => schedule !== null);
    if (!next?.schedule) return undefined;
    return {
      time: next.schedule.time,
      dayOffset: next.schedule.dayOffset,
      timeZone: next.schedule.timeZone,
      title: next.entry.kind === "item" ? next.entry.item.title : next.entry.booking.title,
    };
  }

  function editItemAtEntry(item: ItemRecord, entryIndex: number, day: DayRecord, trigger?: HTMLButtonElement) {
    const isDrive = item.category === "TRANSPORT" && item.transportMode === "CAR";
    const nextEditor: EditorState = {
      kind: "item",
      dayId: item.dayId,
      item,
      driveArrivalTarget: isDrive ? driveArrivalTargetAfter(entryIndex, day) : undefined,
    };
    if (trigger) openEditor(trigger, nextEditor);
    else setEditor(nextEditor);
  }

  function travelEditor(dayId: string, origin: string, destination: string, insertAfterRef?: string, driveArrivalTarget?: { time: string; title: string; dayOffset: number; timeZone: string | null }): EditorState {
    // Route endpoints are creation-time suggestions; the traveler chooses the mode in the editor.
    return {
      kind: "item",
      dayId,
      insertAfterRef,
      driveArrivalTarget,
      draft: {
        dayId,
        title: "",
        category: "TRANSPORT",
        transportMode: "",
        origin,
        destination,
        attendanceMode: "FOLLOW_DAY",
      },
    };
  }

  function addTravelAfter(entry: TimelineEntry, entryIndex: number) {
    if (!selectedDay) return;
    setEditor(travelEditor(
      selectedDay.id,
      arrivalLocationAfterEntry(entry, selectedDay),
      nextDriveDestinationAfter(entryIndex, selectedDay),
      entry.ref,
      driveArrivalTargetAfter(entryIndex, selectedDay),
    ));
  }

  function renderTimelineCosts(costs: MoneyEntryRecord[], parentTitle?: string, rooms?: BookingRecord["rooms"]) {
    if (!costs.length) return null;
    return <ul className="timeline-costs" role="list">{costs.map((cost) => {
      const room = rooms?.find(({ costId }) => costId === cost.id);
      const roomTitle = room && parentTitle && cost.title === stayRoomCostTitle(parentTitle, room.title) ? room.title : null;
      const title = roomTitle ?? (cost.title === parentTitle ? translate(thai, "plannerClient", "cost") : cost.title);
      const status = costDisplayStatus(cost);
      const showStatus = room || status === "REFERENCE" || status === "ESTIMATE";
      const detailId = `timeline-cost-amount-${cost.id}`;
      return <li className="timeline-cost-row" key={cost.id}>
        <span className="timeline-cost-icon" aria-hidden="true">{room ? <BedDouble size={16} /> : <Wallet size={16} />}</span>
        {canEdit ? <button type="button" className="timeline-cost-label" dir="auto"
          aria-label={`${translate(thai, "plannerClient", "editCost")}: ${roomTitle ?? cost.title}`}
          aria-describedby={detailId}
          onClick={(event) => openEditor(event.currentTarget, { kind: "money", entry: cost })}>{title}</button>
          : <span className="timeline-cost-label" dir="auto">{title}</span>}
        <span className="timeline-cost-detail" id={detailId}>
          <strong className="timeline-cost-amount">
            <span>{cost.currency}</span>{"\u00a0"}{formatAmount(toCents(cost.amount), locale)}
          </strong>
          {showStatus && <small className={`cost-state cost-state--${status.toLowerCase()}`}>{statusName(status, locale)}</small>}
        </span>
      </li>;
    })}</ul>;
  }

  function viewCostSource(entry: MoneyEntryRecord) {
    setTravelerFilter("all");
    rememberTabScroll();
    pendingTabOffset.current = null;
    const booking = trip.bookings.find(({ id }) => id === entry.bookingId);
    if (booking) {
      transitionToTab("bookings");
      setSourceTarget(booking.status === "ACTIVE" ? bookingCostTarget(entry.id) : `planner-booking-${booking.id}`);
      return;
    }
    const stopDay = entry.itemId ? trip.days.find(({ items }) => items.some(({ id }) => id === entry.itemId)) : null;
    const day = stopDay ?? trip.days.find(({ id }) => id === entry.dayId);
    if (!day) return;
    selectDay(day.id);
    transitionToTab("itinerary");
    setSourceTarget(stopDay ? `planner-entry-item:${entry.itemId}` : `planner-day-${day.id}`);
  }

  function refreshAfterSave(dayId?: string, addAnother = false) {
    if (dayId) selectDay(dayId);
    setEditor(addAnother && dayId ? { kind: "item", dayId } : null);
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
    setDayAttendanceDraft({ dayId: day.id, ids: day.travelerIds, extraDayIds: [] });
  }

  async function saveTimelineChange(run: () => Promise<{ ok: boolean; error?: string }>, fallback: string) {
    if (timelineSaving.current) return false;
    timelineSaving.current = true;
    setOrderSaving(true);
    try {
      const result = await run();
      if (!result.ok) toast({ kind: "error", message: localizeUserMessage(result.error, locale, fallback) ?? fallback });
      return result.ok;
    } catch {
      toast({ kind: "error", message: fallback });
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
    if (await saveTimelineChange(() => reorderDayEntry(trip.id, dayId, ref, targetIndex), translate(locale, "plannerClient", "couldNotChangeOrder"))) {
      toast({ kind: "success", message: translate(locale, "plannerClient", "movedToPosition", { position: targetIndex + 1, total: refs.length }) });
      router.refresh();
    } else setOrderDraft(previous);
  }

  async function moveStop(itemId: string, destination: string) {
    const saved = await saveTimelineChange(() => moveItemToDay(trip.id, itemId, destination), translate(locale, "plannerClient", "couldNotMoveStop"));
    if (saved) {
      selectDay(destination);
      const day = trip.days.find(({ id }) => id === destination);
      if (day) toast({ kind: "success", message: translate(locale, "plannerClient", "stopMovedToDate", { date: formatDay(day.date, locale) }) });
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

  function confirmChange(title: string, description: string, actionLabel: string, run: () => Promise<{ ok: boolean; error?: string }>, successMessage: string) {
    setConfirmation({
      title,
      description,
      actionLabel,
      successMessage,
      run: async () => {
        const result = await run();
        if (!result.ok) {
          const fallback = translate(locale, "plannerClient", "couldNotSaveThisChange");
          return { ok: false, errorMessage: localizeUserMessage(result.error ?? fallback, locale, fallback) ?? fallback };
        }
        router.refresh();
        return { ok: true };
      },
    });
  }

  async function submitBookingMove(confirmExtend = false) {
    if (!moveBookingId || !moveStartDate || busy) return;
    setBusy(true);
    try {
      const result = await moveBooking(trip.id, moveBookingId, moveStartDate, confirmExtend);
      if (result.confirmationRequired) {
        setMoveMissingDates(result.missingDates ?? []);
        return;
      }
      if (!result.ok) {
        const fallback = translate(locale, "plannerClient", "couldNotMoveThisBooking");
        toast({ kind: "error", message: localizeUserMessage(result.error ?? result.fieldErrors?.startDate ?? fallback, locale, fallback) ?? fallback });
        return;
      }
      setMoveBookingId(null);
      setMoveMissingDates(null);
      setMoveStartDate("");
      toast({ kind: "success", message: translate(locale, "plannerClient", "bookingMoved") });
      router.refresh();
    } catch {
      toast({ kind: "error", message: translate(locale, "plannerClient", "couldNotMoveThisBookingTryAgain") });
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
  }

  function attendanceForItem(item: ItemRecord, day: DayRecord) {
    return item.attendanceMode === "FOLLOW_DAY" ? day.travelerIds : item.travelerIds;
  }

  function timeForEntry(entry: TimelineEntry, day: DayRecord): string | null {
    if (entry.kind === "item") {
      if (usesDetailedTiming(entry.item)) return entry.item.startTime ?? entry.item.endTime ?? null;
      if (entry.item.startTime && entry.item.endTime) return `${entry.item.startTime} – ${entry.item.endTime}`;
      return entry.item.startTime ?? entry.item.endTime ?? null;
    }
    const booking = entry.booking;
    if (day.date === booking.startDate && day.date === booking.endDate) {
      if (booking.kind === "PASS") return translate(thai, "plannerClient", "validToday");
      if (booking.startTime && booking.endTime) return `${booking.startTime} – ${booking.endTime}`;
      if (booking.startTime) return `${translate(thai, "plannerClient", "starts")} ${booking.startTime}`;
      if (booking.endTime) return `${translate(thai, "plannerClient", "ends")} ${booking.endTime}`;
      return translate(thai, "plannerClient", "oneDayBooking");
    }
    if (day.date === booking.startDate) {
      const label = booking.kind === "STAY" ? (translate(thai, "plannerClient", "checkIn"))
        : booking.kind === "RENTAL" ? (translate(thai, "plannerClient", "pickup")) : (translate(thai, "plannerClient", "firstValidDay"));
      return [label, booking.startTime].filter(Boolean).join(" · ");
    }
    if (day.date === booking.endDate) {
      const label = booking.kind === "PASS" ? (translate(thai, "plannerClient", "lastValidDay")) : bookingEndLabel(booking.kind, thai);
      return [label, booking.endTime].filter(Boolean).join(" · ");
    }
    if (booking.kind === "STAY") return translate(thai, "plannerClient", "overnightStay");
    return booking.kind === "PASS" ? (translate(thai, "plannerClient", "validToday")) : (translate(thai, "plannerClient", "rentalInProgress"));
  }

  function driveConnectionWarning(item: ItemRecord, entryIndex: number, day: DayRecord) {
    if (!item.startTime || item.driveDurationMinutes === null) return null;
    const next = selectedDayEntries.slice(entryIndex + 1).filter(matchesTraveler).flatMap((entry) => {
      const schedule = scheduledStartForEntry(entry, day);
      return schedule ? [{ entry, schedule }] : [];
    })[0];
    if (!next) return null;
    if ((item.startTimeZone || next.schedule.timeZone) && item.startTimeZone !== next.schedule.timeZone) return null;
    const [departureHour, departureMinute] = item.startTime.split(":").map(Number);
    const [nextHour, nextMinute] = next.schedule.time.split(":").map(Number);
    const availableMinutes = next.schedule.dayOffset * 1440 + nextHour * 60 + nextMinute - (departureHour * 60 + departureMinute);
    const remainingMinutes = availableMinutes - item.driveDurationMinutes - (item.driveBufferMinutes ?? 0);
    if (remainingMinutes < 0) return { type: "late", minutes: Math.abs(remainingMinutes), title: next.entry.kind === "item" ? next.entry.item.title : next.entry.booking.title };
    if (remainingMinutes < 15) return { type: "tight", minutes: remainingMinutes, title: next.entry.kind === "item" ? next.entry.item.title : next.entry.booking.title };
    return null;
  }

  function attendees(ids: string[]) {
    return ids.map((id) => trip.travelers.find((traveler) => traveler.id === id)).filter(Boolean) as TripRecord["travelers"];
  }

  function participantLabel(count: number, guests = false) {
    const key = guests
      ? (count === 1 ? "guestCountOne" : "guestCountMany")
      : (count === 1 ? "travelerCountOne" : "travelerCountMany");
    return translate(locale, "plannerClient", key, { count });
  }

  const addStop = canEdit && selectedDay && <AddPlannerItem
    locale={locale}
    label={translate(thai, "plannerClient", "addItem")}
    className="add-stop-top"
    onChoose={(trigger, choice) => {
      if (choice.kind === "item") openEditor(trigger, { kind: "item", dayId: selectedDay.id });
      else if (choice.kind === "travel") {
        const previous = selectedDayEntries.at(-1);
        openEditor(trigger, travelEditor(selectedDay.id, previous ? arrivalLocationAfterEntry(previous, selectedDay) : "", "", previous?.ref));
      } else openEditor(trigger, { kind: "booking", bookingKind: choice.bookingKind });
    }}
  />;

  return (
    <main className="planner-main" aria-busy={switchingTrip || undefined}>
      {switchingTrip && <div className="planner-route-progress" role="status"><span className="sr-only">{translate(thai, "plannerClient", "switchingTrip")}</span></div>}
      <section className="trip-hero" aria-labelledby="trip-title" data-overview-open={overviewOpen}>
        <div className="trip-hero-content">
          <div className="trip-hero-summary">
            <h1 id="trip-title">{trip.title}</h1>
            {(trip.location || tripDates || hasTravelers) && <div className="trip-hero-meta">
              {trip.location && <span><MapPin size={16} aria-hidden="true" /><MapLink location={trip.location} locale={locale} /></span>}
              {tripDates && <span><CalendarDays size={16} aria-hidden="true" />{tripDates}</span>}
              {hasTravelers && <span title={tripTravelerCount} aria-label={tripTravelerCount}><Users size={16} aria-hidden="true" />{trip.travelers.length}</span>}
            </div>}
          </div>
          {hasTripOverviewContent && <Button type="button" variant="outline" size="icon" className="trip-overview-toggle"
            aria-label={translate(locale, "plannerClient", "tripOverview")} aria-expanded={overviewOpen}
            aria-controls="trip-overview" onClick={() => setOverviewOpen((open) => !open)}>
            <ChevronDown aria-hidden="true" />
          </Button>}
        </div>
        <div className="trip-plan-actions" role="group" aria-label={translate(thai, "plannerClient", "tripActions")}>
          <TripExport tripId={trip.id} tripTitle={trip.title} canShare={canManage} thai={thai} sharing={sharing} />
          {canEdit && (
            <ItineraryOptions showLabel label={translate(thai, "plannerClient", "tripOptions")} items={[
              { label: translate(thai, "plannerClient", "editTripDetails"), icon: Pencil, action: () => setEditor({ kind: "trip" }) },
              { label: translate(thai, "aiPlanner", "planWithAi"), icon: MessageSquareText, action: () => setAiOpen(true) },
              { label: translate(thai, "plannerClient", "editJson"), icon: FileJson, action: () => setJsonOpen(true) },
            ]} dangerItem={canManage ? { label: translate(thai, "plannerClient", "deleteTrip"), icon: Trash2, action: () => setConfirmation({
              title: translate(thai, "plannerClient", "deleteTripConfirm", { title: trip.title }),
              description: translate(thai, "plannerClient", "deleteTripDescription"),
              actionLabel: translate(thai, "plannerClient", "deleteTrip"),
              run: async () => {
                const result = await deleteTrip(trip.id);
                if (!result.ok) {
                  const fallback = translate(locale, "plannerClient", "couldNotSaveThisChange");
                  return { ok: false, errorMessage: localizeUserMessage(result.error ?? fallback, locale, fallback) ?? fallback };
                }
                router.replace("/trips");
                return { ok: true };
              },
            }) } : undefined} />
          )}
        </div>
        {hasTripOverviewContent && <div className="trip-overview" id="trip-overview">
          <AttachedFiles attachments={trip.attachments} />
          {trip.coverImageUrl && <div className="trip-hero-media"><ImageFallback src={trip.coverImageUrl} alt={trip.title} className="trip-hero-image" /></div>}
        </div>}
      </section>

      <Tabs ref={tabsRoot} value={activeTab} onValueChange={changeTab}>
        <TabsList ref={tabsList} className="planner-tabs" aria-label={translate(thai, "plannerClient", "tripSections")}>
          {tabs.map(({ id, icon: Icon }) => (
            <TabsTrigger className="planner-tab" value={id} key={id}>
              <span className="planner-tab-icon"><Icon size={18} aria-hidden="true" /></span>
              <span className="planner-tab-label">{optionLabels.tabs[id]}</span>
            </TabsTrigger>
          ))}
        </TabsList>

      <MotionBoundary mode="update" name="charntrip-planner-sections">
      <TabsContent value="itinerary" forceMount className="planner-content itinerary-content">
        <h2 className="sr-only">{translate(thai, "plannerClient", "itinerary")}</h2>
        {canEdit && !trip.days.some(day => day.items.length || day.bookings.length) && <div className="ai-plan-invitation"><div><strong>{translate(thai, "plannerClient", "startWithAnAiDraft")}</strong><p>{translate(thai, "plannerClient", "takeAPromptToYourAiThenBringThePlanHereToMakeItYours")}</p></div><AiPlannerButton trip={trip} locale={locale} /></div>}
        {selectedDay ? <>
          <div className="day-dashboard">
            <DayStrip days={trip.days} selectedId={selectedDayId} todayId={todayDayId} onSelect={selectDay} onAdd={openDates} canEdit={canEdit} locale={locale} visible={activeTab === "itinerary"} dropDay={dragPreview?.target?.kind === "day" && dragPreview.target.id !== selectedDayId ? dragPreview.target.id : undefined} />
            <div className="day-heading" id={`planner-day-${selectedDay.id}`} tabIndex={-1}
              data-single-day={trip.days.length === 1 || undefined} data-date-only={(!selectedDay.title && !selectedDay.route) || undefined}>
              <div className="day-heading-copy">
                {selectedDay.title && <p className="day-heading-date">{formatDay(selectedDay.date, locale, { weekday: "long", month: "short", day: "numeric" })}</p>}
                <h3 data-date-title={!selectedDay.title || undefined}>{selectedDay.title || formatDay(selectedDay.date, locale, { weekday: "long", month: "short", day: "numeric" })}
                  {selectedDay.id === todayDayId && <span className="day-current-label">{translate(thai, "plannerClient", "today")}</span>}
                </h3>
                {selectedDay.route && <p><Route size={14} aria-hidden="true" />{selectedDay.route}</p>}
              </div>
              <div className="day-heading-context">
                {(canEdit || dayTravelers.length > 0) && <div className="day-attendees">
                  {canEdit ? <Button variant="ghost" className="day-attendance-button" type="button" onClick={(event) => openAttendance(selectedDay, event.currentTarget)}>
                    <Users aria-hidden="true" />
                    <span>{dayTravelers.length ? dayTravelerCount : hasTravelers ? chooseTravelersLabel : addTravelerLabel}</span>
                    {dayTravelers.length > 0 && <ChevronDown aria-hidden="true" />}
                  </Button> : <ParticipantCount label={dayTravelerCount} heading={travelersHeading} people={dayTravelers} />}
                </div>}
                {selectedDayEntries.length > 0 && trip.travelers.length > 1 && <div className="itinerary-traveler-filter">
                  <Select value={filterId} onValueChange={setTravelerFilter}>
                    <SelectTrigger className="itinerary-traveler-trigger" aria-label={thai ? "ดูแผนตามผู้ร่วมทริป" : "View plan by traveler"}><Users size={16} aria-hidden="true" /><SelectValue /></SelectTrigger>
                    <SelectContent fitContent className="itinerary-traveler-options">
                      <SelectItem value="all">{getMessages(locale).copy.plannerBudget.labels.everyone}</SelectItem>
                      {trip.travelers.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>}
              </div>
              <div className="day-heading-actions">
                <Button asChild type="button" variant="ghost" size="sm" className="day-save-pdf"
                  aria-label={translate(thai, "plannerClient", "saveDayAsPdf")} title={translate(thai, "plannerClient", "saveDayAsPdf")}>
                  <a href={`/trips/${trip.id}/export?day=${encodeURIComponent(selectedDay.id)}`} target="_blank" rel="noopener noreferrer">
                    <FileDown aria-hidden="true" /><span>{translate(thai, "plannerClient", "savePdf")}</span>
                  </a>
                </Button>
                {canEdit && <>
                  {selectedDayEntries.length > 0 && addStop}
                  <ItineraryOptions className="day-options-trigger" label={translate(thai, "plannerClient", "dayOptions")} items={[
                    { label: translate(thai, "plannerClient", "editDay"), icon: Pencil, action: () => setEditor({ kind: "day", dayId: selectedDay.id }) },
                    { label: translate(thai, "plannerClient", "manageTripDates"), icon: CalendarDays, action: () => setDatesOpen(true) },
                    { label: translate(thai, "plannerClient", "addDayCost"), icon: Wallet, action: () => setEditor({ kind: "money", dayId: selectedDay.id }) },
                  ]}>
                      <DropdownMenuItem disabled={orderSaving || selectedDayEntries.length < 2} onSelect={async () => {
                        if (await saveTimelineChange(() => sortDayByTime(trip.id, selectedDay.id), translate(locale, "plannerClient", "couldNotSortThisDay"))) {
                          setOrderDraft(null);
                          toast({ kind: "success", message: translate(locale, "plannerClient", "daySortedByTime") });
                          router.refresh();
                        }
                      }}><Clock3 />{translate(thai, "plannerClient", "sortByTime")}</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" onSelect={() => confirmChange(
                        translate(locale, "plannerClient", "deleteDateConfirm", { date: formatDay(selectedDay.date, locale) }),
                        translate(thai, "plannerClient", "thisRemovesTheDaySStopsAndTheirAttachmentsBookingsStayInBookingsAndCostsKeepTheirCurrentSharesInBudget"),
                        translate(thai, "plannerClient", "deleteDay"),
                        () => deleteDay(trip.id, selectedDay.id),
                        translate(locale, "plannerClient", "dayDeleted"),
                      )}><Trash2 />{translate(thai, "plannerClient", "deleteDay")}</DropdownMenuItem>
                  </ItineraryOptions>
                </>}
              </div>
            </div>
          </div>
          {canEdit && <DayPlanCheck items={placesToAdd} locale={locale}
            onFix={(item, entryIndex) => editItemAtEntry(item, entryIndex, selectedDay)} />}
          {filterId === "all" && hasDriveSummary && <div className="drive-day-summary" role="note" aria-label={translate(thai, "plannerClient", "drivingForTheDay")}>
            <span className="drive-day-summary-label">
              <CarFront aria-hidden="true" />
              <strong>{translate(thai, "plannerClient", "drivingForTheDay")}</strong>
            </span>
            <DriveSummary locale={locale} drive={{
              driveDurationMinutes: driveTotalMinutes || null,
              driveDistanceKm: driveTotalDistance || null,
              driveBufferMinutes: driveTotalBuffer || null,
            }} />
          </div>}
          {trip.moneyEntries.some((entry) => entry.dayId === selectedDay.id && !entry.itemId && !entry.bookingId) && (
            <div className="day-costs">{renderTimelineCosts(trip.moneyEntries.filter((entry) => entry.dayId === selectedDay.id && !entry.itemId && !entry.bookingId))}</div>
          )}
          {filterId === "all" && <SplitPlanOverview day={selectedDay} travelers={trip.travelers} locale={locale}
            items={selectedDayEntries.flatMap((entry) => entry.kind === "item" ? [entry.item] : [])} />}
          {selectedDayEntries.length && !selectedDayEntries.some(matchesTraveler) ? <p className="itinerary-filter-empty">{thai ? "วันนี้ยังไม่มีแผนสำหรับคนนี้" : "No plans for this traveler on this day."}</p>
          : selectedDayEntries.length ? <div className="timeline-list" aria-label={translate(thai, "plannerClient", "itineraryTimeline")}>
            {selectedDayEntries.map((entry, entryIndex) => {
              if (!matchesTraveler(entry)) return null;
              const item = entry.kind === "item" ? entry.item : null;
              const booking = entry.kind === "booking" ? entry.booking : null;
              const transport = item?.transportBookingId ? trip.bookings.find(({ id }) => id === item.transportBookingId) : undefined;
              const title = item?.title ?? booking?.title ?? "";
              const category = item?.category ?? booking?.kind ?? "OTHER";
              const Icon = categoryIcons[category] ?? Ticket;
              const transportModeName = item?.transportMode === "OTHER"
                ? item.transportModeOther || optionLabels.transportModes.OTHER
                : item?.transportMode ? transportModeLabels[item.transportMode] ?? item.transportMode : null;
              const travelerIds = item ? attendanceForItem(item, selectedDay) : [...new Set([
                ...(booking?.travelerIds ?? []),
                ...(booking?.rooms ?? []).filter((room) =>
                  selectedDay.date >= (room.startDate ?? booking!.startDate) &&
                  selectedDay.date <= (room.endDate ?? booking!.endDate)).flatMap((room) => room.travelerIds),
              ])];
              const people = attendees(travelerIds);
              const dayRoster = new Set(selectedDay.travelerIds);
              const outside = item?.attendanceMode === "SELECTED" ? people.filter((person) => !dayRoster.has(person.id)) : [];
              const time = timeForEntry(entry, selectedDay);
              const isBookingStart = booking?.startDate === selectedDay.date;
              const showsBookingDetails = booking && trip.days.find((day) => day.bookings.some(({ id }) => id === booking.id))?.id === selectedDay.id;
              const bookingEnd = booking?.status === "ACTIVE" && isBookingStart && booking.startDate !== booking.endDate
                ? formatDay(booking.endDate, locale, {
                  month: "short",
                  day: "numeric",
                  year: booking.startDate.slice(0, 4) !== booking.endDate.slice(0, 4) ? "numeric" : undefined,
                })
                : null;
              const imageUrl = item?.imageUrl ?? booking?.imageUrl ?? null;
              const documents = item?.attachments ?? (showsBookingDetails ? booking?.attachments : undefined) ?? [];
              const links = item?.links ?? booking?.links ?? [];
              const categoryLabel = categoryName(category, locale);
              const isStay = booking?.kind === "STAY";
              const matchesDayGroup = people.length === dayTravelers.length && people.every(({ id }) => dayRoster.has(id));
              const participantSummary = !matchesDayGroup && (item?.attendanceMode === "SELECTED" || people.length > 0)
                ? item && people.length < dayTravelers.length && outside.length === 0
                  ? translate(locale, "plannerClient", "stopAttendingCount", { count: people.length, total: dayTravelers.length })
                  : participantLabel(people.length, isStay)
                : null;
              const editorItems = item ? [
                { label: translate(thai, "plannerEditor", item.category === "TRANSPORT" && item.transportMode === "CAR" ? "editDrive" : "editStop"), icon: Pencil, action: () => editItemAtEntry(item, entryIndex, selectedDay) },
                { label: translate(thai, "plannerClient", "addTravelAfter"), icon: Route, action: () => addTravelAfter(entry, entryIndex) },
                { label: translate(thai, "plannerClient", "addCost"), icon: Plus, action: () => setEditor({ kind: "money", itemId: item.id }) },
                ...(trip.days.length > 1 ? [{
                  label: translate(thai, "plannerClient", "moveToDay"), icon: CalendarDays,
                  action: () => setMoveStopDraft({ item, destination: "" }),
                }] : []),
                { label: translate(thai, "plannerClient", "copyStop"), icon: Copy, action: () => setEditor({
                  kind: "item",
                  dayId: item.dayId,
                  copy: true,
                  item: { ...item, imageUrl: null, attachments: [] },
                }) },
              ] : booking ? [
                { label: translate(thai, "plannerClient", "editBooking"), icon: Pencil, action: () => setEditor({ kind: "booking", booking }) },
                { label: translate(thai, "plannerClient", "addTravelAfter"), icon: Route, action: () => addTravelAfter(entry, entryIndex) },
                { label: translate(thai, "plannerClient", "addCost"), icon: Plus, action: () => setEditor({ kind: "money", bookingId: booking.id }) },
                { label: translate(thai, "plannerClient", "moveBookingDates"), icon: CalendarDays, action: () => openMoveDialog(booking) },
              ] : [];
              const linkedCosts = booking
                ? trip.moneyEntries.filter((cost) => {
                  if (cost.bookingId !== booking.id) return false;
                  const roomStart = booking.rooms?.find(({ costId }) => costId === cost.id)?.startDate;
                  const arrivalDay = roomStart && trip.days.find(({ date, bookings }) =>
                    date === roomStart && bookings.some(({ id }) => id === booking.id));
                  return arrivalDay ? arrivalDay.id === selectedDay.id : showsBookingDetails;
                })
                : item ? trip.moneyEntries.filter((cost) => cost.itemId === item.id) : [];
              const draggedIndex = dragPreview ? selectedDayEntries.findIndex(({ ref }) => ref === dragPreview.ref) : -1;
              const dropSide = dragPreview?.target?.kind === "entry" && dragPreview.target.id === entry.ref && draggedIndex !== entryIndex
                ? draggedIndex < entryIndex ? "after" : "before" : undefined;
              const rentalPlaces = booking?.kind === "RENTAL" ? rentalEndpoints(booking) : null;
              const isRentalReturn = rentalPlaces && selectedDay.date === booking?.endDate;
              const sharedRentalPlace = rentalPlaces && rentalPlaces.pickup === rentalPlaces.dropoff;
              const rentalDayPlace = isBookingStart ? rentalPlaces?.pickup : isRentalReturn ? rentalPlaces?.dropoff : null;
              const location = rentalPlaces ? rentalDayPlace?.location : item?.location ?? booking?.location;
              const googleMapsUrl = rentalPlaces ? rentalDayPlace?.googleMapsUrl : item?.googleMapsUrl ?? booking?.googleMapsUrl;
              const sameDayReturn = isBookingStart && isRentalReturn && !sharedRentalPlace;
              const isDrive = item?.category === "TRANSPORT" && item.transportMode === "CAR";
              const driveDirectionsUrl = isDrive ? item.googleMapsUrl ?? googleMapsDrivingDirectionsUrl(item.origin ?? "", item.destination ?? "") : null;
              const connectionWarning = isDrive && item ? driveConnectionWarning(item, entryIndex, selectedDay) : null;
              return <article className="timeline-entry" id={`planner-entry-${entry.ref}`} tabIndex={-1} key={entry.ref} data-entry-ref={entry.ref} data-has-time={time !== null} data-dragging={dragPreview?.ref === entry.ref || undefined} data-drop-side={dropSide}>
                {time && (canEdit && item
                  ? <button type="button" className="timeline-time timeline-time-edit"
                    aria-label={translate(locale, "plannerClient", "editTimeForTitle", { title })}
                    onClick={(event) => editItemAtEntry(item, entryIndex, selectedDay, event.currentTarget)}>{time}</button>
                  : <div className="timeline-time">{time}</div>)}
                <span className="timeline-marker" data-category={category} aria-hidden="true">
                  {booking ? <BookingIconGlyph icon={booking.icon} size={16} /> : item?.icon ? <BookingIconGlyph icon={item.icon} size={16} /> : <Icon size={16} />}
                </span>
                <h4 className="timeline-title">{title}</h4>
                {canEdit && <div className="timeline-entry-actions">
                  {filterId === "all" && <Button variant="ghost" size="icon" className="drag-grip" type="button" aria-disabled={orderSaving}
                    aria-label={translate(thai, "plannerClient", "dragToReorderTitleOrUseTheArrowKeysToMove", { "title": title })} onPointerDown={(event) => {
                      if (timelineSaving.current || !event.isPrimary || event.button !== 0) return;
                      activePointer.current = { ref: entry.ref, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }} onPointerMove={previewDrop} onPointerUp={(event) => void onGripPointerUp(event, selectedDay)}
                    onPointerCancel={clearDrag} onLostPointerCapture={clearDrag} onKeyDown={(event) => {
                      if (event.key === "Escape") clearDrag();
                      if (event.key === "ArrowUp" && entryIndex > 0) { event.preventDefault(); void updateEntryOrder(selectedDay.id, entry.ref, entryIndex - 1); }
                      if (event.key === "ArrowDown" && entryIndex < selectedDayEntries.length - 1) { event.preventDefault(); void updateEntryOrder(selectedDay.id, entry.ref, entryIndex + 1); }
                    }}><GripVertical aria-hidden="true" /></Button>}
                  <ItineraryOptions className="timeline-entry-menu" label={translate(thai, "plannerClient", "actionsForTitle", { "title": title })} items={editorItems}>
                    <DropdownMenuItem disabled={filterId !== "all" || orderSaving || entryIndex === 0} onSelect={() => void updateEntryOrder(selectedDay.id, entry.ref, entryIndex - 1)}><ArrowUp />{translate(thai, "plannerClient", "moveUp")}</DropdownMenuItem>
                    <DropdownMenuItem disabled={filterId !== "all" || orderSaving || entryIndex === selectedDayEntries.length - 1} onSelect={() => void updateEntryOrder(selectedDay.id, entry.ref, entryIndex + 1)}><ArrowDown />{translate(thai, "plannerClient", "moveDown")}</DropdownMenuItem>
                    {item && <><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive" onSelect={() => confirmChange(translate(locale, "plannerClient", "deleteStopConfirm", { title: item.title }), translate(thai, "plannerClient", "linkedCostsAndPaymentsStayInBudget"), translate(thai, "plannerClient", "deleteStop"), () => deleteItem(trip.id, item.id), translate(locale, "plannerClient", "stopDeleted"))}><Trash2 />{translate(thai, "plannerClient", "deleteStop")}</DropdownMenuItem></>}
                  </ItineraryOptions>
                </div>}
                <div className="timeline-entry-details">
                  <div className="timeline-meta">
                    {!(booking?.kind === "STAY" && bookingEnd) && <span className="timeline-category" data-category={category}>{transportModeName || categoryLabel}</span>}
                    {bookingEnd && booking && <span className="booking-continuation-note"><CalendarDays size={14} aria-hidden="true" />{bookingEndLabel(booking.kind, thai)} <time dateTime={booking.endDate}>{bookingEnd}</time></span>}
                    {!isDrive && (location || googleMapsUrl) && <p className="timeline-location"><MapPin size={14} aria-hidden="true" />{sameDayReturn && translate(thai, "plannerClient", "pickup")}<MapLink location={location ?? ""} googleMapsUrl={googleMapsUrl} locale={locale} /></p>}
                    {sameDayReturn && <p className="timeline-location"><MapPin size={14} aria-hidden="true" />{translate(thai, "plannerClient", "return")} <MapLink location={rentalPlaces.dropoff.location ?? ""} googleMapsUrl={rentalPlaces.dropoff.googleMapsUrl} locale={locale} /></p>}
                    {participantSummary && <ParticipantCount label={participantSummary} heading={isStay ? guestsHeading : travelersHeading} people={people} />}
                  </div>
                  {item?.category === "TRANSPORT" && (item.origin || item.destination || item.originGoogleMapsUrl || item.destinationGoogleMapsUrl) ? <p className="timeline-location"><Route size={14} />{(item.origin || item.originGoogleMapsUrl) && <MapLink location={item.origin ?? ""} googleMapsUrl={item.originGoogleMapsUrl} locale={locale} />}{(item.origin || item.originGoogleMapsUrl) && (item.destination || item.destinationGoogleMapsUrl) && <ArrowRight size={13} aria-hidden="true" />}{(item.destination || item.destinationGoogleMapsUrl) && <MapLink location={item.destination ?? ""} googleMapsUrl={item.destinationGoogleMapsUrl} locale={locale} />}</p> : null}
                  {isDrive && item && <DriveSummary drive={item} locale={locale} className="timeline-drive-details">
                    {driveDirectionsUrl && <a href={driveDirectionsUrl} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" />{translate(locale, "plannerClient", "openDrivingDirections")}</a>}
                  </DriveSummary>}
                  {connectionWarning && <div className="drive-connection-warning">
                    <p className="drive-connection-warning-message" role="status"><Clock3 aria-hidden="true" />{connectionWarning.type === "late"
                      ? translate(locale, "plannerClient", "driveEstimateAfterNextStop", { minutes: connectionWarning.minutes, title: connectionWarning.title })
                      : translate(locale, "plannerClient", "driveTightConnection", { minutes: connectionWarning.minutes, title: connectionWarning.title })}</p>
                    {canEdit && item && <Button type="button" variant="ghost" size="sm" className="drive-connection-action"
                      onClick={(event) => editItemAtEntry(item, entryIndex, selectedDay, event.currentTarget)}>
                      <Pencil aria-hidden="true" />{translate(locale, "plannerClient", "adjustTime")}
                    </Button>}
                  </div>}
                  {item && usesDetailedTiming(item) && <StopTimingDetails item={item} date={selectedDay.date} locale={locale} />}
                  {transport && <p className="timeline-location">
                    {transport.kind === "PASS" ? <Ticket size={14} /> : <CarFront size={14} />}
                    {transport.title}{transport.status === "CANCELLED" ? (translate(thai, "plannerClient", "cancelled")) : selectedDay.date < transport.startDate || selectedDay.date > transport.endDate ? (translate(thai, "plannerClient", "outsideBookingDates")) : ""}
                  </p>}
                  {renderTimelineCosts(linkedCosts, title, booking?.rooms)}
                  {booking?.status === "CANCELLED" && <p className="booking-cancelled-note">{translate(thai, "plannerClient", "cancelledBooking")}</p>}
                  {outside.length > 0 && <p className="attendance-warning" role="status">
                    {translate(thai, "plannerClient", "outsideTheDaySGroup")}: {outside.map((person) => person.name).join(", ")}
                  </p>}
                  {(item?.notes || imageUrl || documents.length > 0 || links.length > 0) && <div className="timeline-materials">
                    {item?.notes && <p className="timeline-notes">{item.notes}</p>}
                    <TimelineResources attachments={documents} imageUrl={imageUrl} links={links} thai={thai} />
                  </div>}
                </div>
              </article>;
            })}
          </div> : <EmptyState className="day-empty-state" variant="centered" icon={MapPin}
            title={translate(thai, "plannerClient", "noStopsYet")}
            description={canEdit ? (translate(thai, "plannerClient", "addTheFirstPlaceMealOrActivityForThisDay")) : undefined}
            action={addStop} />}
        </> : <EmptyState className="planner-empty-day" variant="centered" icon={CalendarDays}
          title={translate(thai, "plannerClient", "noTripDatesYet")}
          description={translate(thai, "plannerClient", "startPlanningByAddingYourTripDates")}
          action={canEdit && <Button onClick={(event) => openDates(event.currentTarget)}><Plus aria-hidden="true" />{translate(thai, "plannerClient", "addDates")}</Button>} />}
      </TabsContent>

      <TabsContent value="travelers" className="planner-content traveler-content">
        <div className="section-heading-row section-heading-divider"><h2>{translate(thai, "plannerClient", "travelers")}</h2>{canEdit && <Button onClick={(event) => openEditor(event.currentTarget, { kind: "traveler", dayId: selectedDayId ?? undefined })}><Plus aria-hidden="true" />{addTravelerLabel}</Button>}</div>
        <div className="roster-row" aria-label={translate(thai, "plannerClient", "tripTravelerRoster")}>
          {trip.travelers.map((traveler) => {
            const content = <>
              <span className="traveler-avatar" aria-hidden="true" style={{ backgroundColor: traveler.color }}>{traveler.name.slice(0, 1).toUpperCase()}</span>
              <span className="roster-person-copy"><strong>{traveler.name}</strong>{traveler.email && <small>{traveler.email}</small>}</span>
            </>;
            return canEdit ? <Button key={traveler.id} type="button" variant="ghost" className="roster-person"
              aria-label={`${translate(thai, "plannerClient", "editTraveler")}: ${traveler.name}`}
              onClick={(event) => openEditor(event.currentTarget, { kind: "traveler", traveler })}>{content}<span className="row-edit-label" aria-hidden="true">{translate(locale, "plannerClient", "edit")}</span></Button>
              : <div className="roster-person" key={traveler.id}>{content}</div>;
          })}
          {!hasTravelers && <EmptyState className="roster-empty-state" icon={Users} variant="centered" illustration="travelers"
            title={translate(thai, "plannerClient", "noTravelersYet")}
            description={translate(thai, "plannerClient", "addPeopleToSetWhoSJoiningEachDay")} />}
        </div>
        {hasTravelers && (trip.days.length ? <details className="task-options attendance-disclosure">
          <summary>{translate(thai, "plannerClient", "travelersByDay")}<ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="attendance-table-wrap"><table className="attendance-table">
            <thead><tr><th scope="col">{translate(thai, "plannerClient", "traveler")}</th>{trip.days.map((day) => <th scope="col" key={day.id}>
              <span>{formatDay(day.date, locale, { weekday: "short" })}</span>
              <strong>{formatDay(day.date, locale, { month: "short", day: "numeric" })}</strong>
            </th>)}</tr></thead>
            <tbody>{trip.travelers.map((traveler) => <tr key={traveler.id}>
              <th scope="row"><span className="traveler-table-person"><span className="traveler-avatar" aria-hidden="true" style={{ backgroundColor: traveler.color }}>{traveler.name.slice(0, 1).toUpperCase()}</span>{traveler.name}</span></th>
              {trip.days.map((day) => {
                const isAttending = day.travelerIds.includes(traveler.id);
                return <td key={day.id}>
                  <span className="sr-only">{isAttending ? (translate(thai, "plannerClient", "attending")) : (translate(thai, "plannerClient", "notAttending"))}</span>
                  {isAttending ? <Check className="attendance-present" size={16} aria-hidden="true" /> : <span aria-hidden="true">–</span>}
                </td>;
              })}
            </tr>)}</tbody>
            {canEdit && <tfoot><tr><th>{translate(thai, "plannerClient", "editAttendance")}</th>{trip.days.map((day) => <td key={day.id}>
              <Button type="button" variant="ghost" aria-label={`${translate(thai, "plannerClient", "editAttendance")} · ${formatDay(day.date, locale)}`} onClick={(event) => openAttendance(day, event.currentTarget)}>{translate(thai, "plannerClient", "edit")}</Button>
            </td>)}</tr></tfoot>}
          </table></div>
          <div className="mobile-attendance-list">
            {trip.days.map((day) => {
              const roster = attendees(day.travelerIds);
              const date = formatDay(day.date, locale, { weekday: "short", month: "short", day: "numeric" });
              const attendanceCount = translate(locale, "plannerClient", "attendingCount", { attending: roster.length, total: trip.travelers.length });
              const content = <>
                <span className="attendance-day-label"><strong>{date}</strong><span>{attendanceCount}</span></span>
                {canEdit
                  ? <TravelerAvatarStack travelers={roster} size="small" maxVisible={3} />
                  : <span className="attendance-day-names">{roster.map(({ name }) => name).join(", ")}</span>}
              </>;
              return canEdit
                ? <Button key={day.id} type="button" variant="ghost" className="attendance-day-row" aria-label={`${translate(locale, "plannerClient", "editAttendance")} · ${date} · ${attendanceCount}`} onClick={(event) => openAttendance(day, event.currentTarget)}>{content}<span className="row-edit-label" aria-hidden="true">{translate(locale, "plannerClient", "edit")}</span></Button>
                : <div key={day.id} className="attendance-day-row">{content}</div>;
            })}
          </div>
        </details> : <EmptyState className="itinerary-empty-note" icon={CalendarDays}
          title={translate(thai, "plannerClient", "noTripDatesYet")}
          description={translate(thai, "plannerClient", "addDatesToChooseTravelersForEachDay")}
          action={canEdit && <Button variant="outline" onClick={(event) => openDates(event.currentTarget)}><Plus aria-hidden="true" />{translate(thai, "plannerClient", "addDates")}</Button>} />)}
      </TabsContent>

      <TabsContent value="bookings" forceMount className="planner-content bookings-content">
        <div className="section-heading-row section-heading-divider"><h2>{translate(thai, "plannerClient", "bookings")}</h2>{canEdit && <AddPlannerItem
          locale={locale}
          label={translate(thai, "plannerClient", "addBooking")}
          includePlace={false}
          onChoose={(trigger, choice) => {
            if (choice.kind === "booking") openEditor(trigger, { kind: "booking", bookingKind: choice.bookingKind });
          }}
        />}</div>
        {activeBookings.length ? <div className="booking-groups">
          {(["STAY", "RENTAL", "PASS"] as const).map((kind) => {
            const group = activeBookings.filter((booking) => booking.kind === kind);
            if (!group.length) return null;
            return <section className="booking-group" key={kind}><div className="booking-group-heading"><h3>{kind === "STAY" ? (translate(thai, "plannerClient", "stays")) : kind === "RENTAL" ? (translate(thai, "plannerClient", "rentals")) : (translate(thai, "plannerClient", "ticketsPasses"))}</h3><span>{group.length}</span></div>
              <div className="booking-list">{group.map((booking) => {
                const span = daysBetween(booking.startDate, booking.endDate);
                const touched = span + 1;
                const roomGuestIds = new Set([...booking.travelerIds, ...(booking.rooms ?? []).flatMap((room) => room.travelerIds)]);
                const names = trip.travelers.filter(({ id }) => roomGuestIds.has(id));
                const roomCostIds = new Set((booking.rooms ?? []).map(({ costId }) => costId));
                const savedCosts = trip.moneyEntries.filter((entry) => entry.bookingId === booking.id && !roomCostIds.has(entry.id));
                const costs = kind === "STAY" ? savedCosts.filter(({ category }) => category !== "LODGING") : savedCosts;
                const rentalPlaces = kind === "RENTAL" ? rentalEndpoints(booking) : null;
                const hasBookingLocation = !rentalPlaces && Boolean(booking.location || booking.googleMapsUrl);
                const rentalStops = rentalPlaces ? [rentalPlaces.pickup, rentalPlaces.dropoff] : [];
                const rentalDays = rentalPlaces ? booking.billableDays ?? estimatedRentalDays(booking.startDate, booking.endDate, booking.startTime, booking.endTime) : null;
                const extraDetails = Boolean(booking.links.length || booking.attachments.length || booking.notes || booking.imageUrl);
                const endpoints = kind === "STAY"
                  ? [translate(thai, "plannerClient", "checkIn"), translate(thai, "plannerClient", "checkOut")]
                  : kind === "RENTAL"
                    ? [translate(thai, "plannerClient", "pickup"), translate(thai, "plannerClient", "return")]
                    : [translate(thai, "plannerClient", "validFrom"), translate(thai, "plannerClient", "validThrough")];
                const dates = [booking.startDate, booking.endDate];
                const times = [booking.startTime, booking.endTime];
                const bookingPhotoUrl = firstPhotoUrl(booking.imageUrl, booking.links);
                const duration = kind === "STAY"
                  ? translate(locale, "plannerClient", span === 1 ? "nightCountOne" : "nightCountMany", { count: span })
                  : kind === "PASS"
                    ? translate(locale, "plannerClient", touched === 1 ? "dayCountOne" : "dayCountMany", { count: touched })
                    : null;

                return <article className="booking-row" id={`planner-booking-${booking.id}`} tabIndex={-1} key={booking.id}>
                  <div className="booking-row-header">
                    <div className="booking-row-identity">
                      {bookingPhotoUrl
                        ? <ImageFallback src={bookingPhotoUrl} alt="" className="booking-row-image" />
                        : <span className="booking-row-kind" data-kind={booking.kind}><BookingIconGlyph icon={booking.icon} size={18} /></span>}
                      <div className="booking-row-copy">
                        <h4>{booking.title}</h4>
                        <div className="booking-row-meta">
                          <span className="booking-row-status">{translate(thai, "plannerClient", "booked")}</span>
                          {booking.vendor && <span className="booking-row-vendor">{booking.vendor}</span>}
                        </div>
                        {(hasBookingLocation || names.length > 0) && <div className="booking-row-context">
                          {hasBookingLocation && <span className="booking-row-location"><MapPin size={13} aria-hidden="true" /><MapLink location={booking.location ?? ""} googleMapsUrl={booking.googleMapsUrl} locale={locale} /></span>}
                          {names.length > 0 && <ParticipantCount label={participantLabel(names.length, kind === "STAY")} heading={kind === "STAY" ? guestsHeading : travelersHeading} people={names} />}
                        </div>}
                      </div>
                    </div>
                    {canEdit && <div className="booking-row-actions">
                      <ItineraryOptions className="booking-more" label={translate(locale, "plannerClient", "moreActionsFor", { title: booking.title })}
                        items={[
                          {
                            label: translate(locale, "plannerClient", "editBooking"),
                            icon: Pencil,
                            action: (button) => openEditor(button, { kind: "booking", booking }),
                          },
                          { label: translate(thai, "plannerClient", "moveDates"), icon: CalendarDays, action: () => openMoveDialog(booking) },
                          ...(kind === "STAY" || costs.length > 0 ? [{
                            label: translate(thai, "plannerClient", kind === "STAY" ? "addBookingCost" : "addAnotherCost"),
                            icon: Wallet,
                            action: (button: HTMLButtonElement) => openEditor(button, { kind: "money", bookingId: booking.id }),
                          }] : []),
                        ]}
                        dangerItem={{
                          label: translate(thai, "plannerClient", "cancelBooking"), icon: X,
                          action: () => confirmChange(translate(locale, "plannerClient", "cancelBookingConfirm", { title: booking.title }), translate(thai, "plannerClient", "theBookingWillBeMarkedCancelledAcrossTheTripYouCanRestoreItFromBookings"), translate(thai, "plannerClient", "cancelBooking"), () => setBookingStatus(trip.id, booking.id, "CANCELLED"), translate(locale, "plannerClient", "bookingCancelled")),
                        }} />
                    </div>}
                  </div>
                  <div className="booking-row-schedule">
                    <dl className={`booking-row-date-range${rentalDays != null ? " booking-row-date-range-rental" : ""}`}>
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
                          {rentalStops[index] && <MapLink className="booking-endpoint-link" location={rentalStops[index].location ?? ""} googleMapsUrl={rentalStops[index].googleMapsUrl} locale={locale} />}
                        </dd>
                      </div>)}
                      {rentalDays != null && <div className="booking-row-agreement-item">
                        <dt>{translate(thai, "plannerClient", booking.billableDays == null ? "estimatedDays" : "agreedDays")}</dt>
                        <dd className="booking-row-agreement">
                          <CalendarDays size={14} aria-hidden="true" />
                          <span>{translate(locale, "plannerClient", rentalDays === 1 ? "dayCountOne" : "dayCountMany", { count: rentalDays })}</span>
                        </dd>
                      </div>}
                    </dl>
                  </div>
                  {kind === "STAY" && <StayRooms booking={booking} trip={trip} availableCosts={savedCosts} canEdit={canEdit} locale={locale}
                    onEditCost={(button, entry) => openEditor(button, { kind: "money", entry })} />}
                  {canEdit && kind !== "STAY" && costs.length === 0 && <div className="booking-row-cost-action">
                    <Button type="button" variant="outline" onClick={(event) => openEditor(event.currentTarget, { kind: "money", bookingId: booking.id })}>
                      <Plus aria-hidden="true" />{translate(thai, "plannerClient", "addCost")}
                    </Button>
                  </div>}
                  {costs.length > 0 && <div className="booking-cost-summary">
                    {costs.map((cost) => {
                      const status = costDisplayStatus(cost);
                      const eligibleIds = cost.followsContext ? booking.travelerIds : cost.shares.map((share) => share.travelerId);
                      const eligibleNames = eligibleIds.map((id) => trip.travelers.find((traveler) => traveler.id === id)?.name).filter(Boolean);
                      const paidCents = cost.payments.reduce((sum, payment) => sum + toCents(payment.amount), 0);
                      const shareLabel = cost.scope === "REFERENCE" ? null
                        : eligibleNames.length ? eligibleNames.join(", ") : costWithoutSharesLabel(cost, locale);
                      const paidLabel = paidCents ? translate(locale, "plannerClient", "paidAmount", { amount: formatMoney(paidCents, cost.currency, locale) }) : null;
                      return <button id={bookingCostTarget(cost.id)} className="booking-cost-summary-row" key={cost.id} type="button" disabled={!canEdit} aria-label={`${translate(thai, "plannerClient", "editCost")}: ${cost.title}`} onClick={(event) => openEditor(event.currentTarget, { kind: "money", entry: cost })}>
                        <span><strong>{cost.title}</strong><small><span className={"cost-state cost-state--" + status.toLowerCase()}>{statusName(status, locale)}</span>{shareLabel && <span>{shareLabel}</span>}{paidLabel && <span>{paidLabel}</span>}</small><strong className="booking-cost-amount">{formatMoney(toCents(cost.amount), cost.currency, locale)}</strong></span>
                      </button>;
                    })}
                  </div>}
                  {extraDetails && <details className="booking-row-extra">
                      <summary>{translate(thai, "plannerClient", "bookingDetails")} <ChevronDown size={14} aria-hidden="true" /></summary>
                      {(booking.links.length > 0 || booking.attachments.length > 0 || booking.imageUrl) && <TimelineResources attachments={booking.attachments} imageUrl={booking.imageUrl} links={booking.links} thai={thai} />}
                      {booking.notes && <p className="booking-notes">{booking.notes}</p>}
                    </details>}
                </article>;
              })}</div>
            </section>;
          })}
        </div> : <EmptyState className="bookings-empty" illustration="bookings" variant="centered" icon={Ticket}
          title={translate(thai, "plannerClient", "noBookingsYet")} description={translate(thai, "plannerClient", "addAStayRentalOrPassItAppearsOnEveryDayItCovers")} />}
        {cancelledBookings.length > 0 && <details className="cancelled-bookings"><summary>{translate(thai, "plannerClient", "cancelledBookings")} <span>{cancelledBookings.length}</span><ChevronDown className="details-chevron" aria-hidden="true" /></summary><div>{cancelledBookings.map((booking) => <div className="cancelled-booking-row" id={`planner-booking-${booking.id}`} tabIndex={-1} key={booking.id}><span>{booking.title}</span>{canEdit && <button type="button" onClick={async () => { const result = await setBookingStatus(trip.id, booking.id, "ACTIVE"); if (!result.ok) toast({ kind: "error", message: localizeUserMessage(result.error ?? translate(locale, "plannerClient", "couldNotRestoreBooking"), locale, translate(locale, "plannerClient", "couldNotRestoreBooking")) ?? translate(locale, "plannerClient", "couldNotRestoreBooking") }); else { toast({ kind: "success", message: translate(locale, "plannerClient", "bookingRestored") }); router.refresh(); } }}>{translate(thai, "plannerClient", "restore")}</button>}</div>)}</div></details>}
      </TabsContent>

      <TabsContent value="budget" forceMount className="planner-content budget-content">
        <PlannerBudget trip={trip} locale={locale} canEdit={canEdit} onEdit={openEditor} onViewSource={viewCostSource}
          onDelete={(id, title) => confirmChange(translate(thai, "plannerClient", "deleteTitle", { "title": title }), translate(thai, "plannerClient", "thisCostAndItsPaymentRecordsWillBeRemovedFromBudget"), translate(thai, "plannerClient", "deleteCost"), () => deleteMoneyEntry(trip.id, id), translate(locale, "plannerClient", "costDeleted"))} />
      </TabsContent>
      </MotionBoundary>

      </Tabs>

      {aiOpen && <AiPlanner trip={trip} locale={locale} onClose={() => setAiOpen(false)} />}
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} locale={locale} />

      <Dialog open={Boolean(dayAttendanceDraft)} onOpenChange={(open) => { if (!open && !busy) setDayAttendanceDraft(null); }}>
        <AppDialog title={translate(thai, "plannerClient", "whoSJoiningThisDay")} icon={<Users />} description={attendanceDay && formatDay(attendanceDay.date, locale, { weekday: "long", month: "short", day: "numeric" })} closeLabel={translate(thai, "plannerClient", "close")} closeDisabled={busy}>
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
              }}>{dayAttendanceDraft.ids.length === trip.travelers.length ? (translate(thai, "plannerClient", "clearAll")) : (translate(thai, "plannerClient", "selectAll"))}</button>
                : trip.travelers.length === 0 && <Button variant="outline" onClick={() => { setDayAttendanceDraft(null); setEditor({ kind: "traveler", dayId: dayAttendanceDraft.dayId }); }}>{addTravelerLabel}</Button>}
              {trip.days.length > 1 && <details className="editor-group attendance-copy-days">
                <summary><CalendarDays size={17} aria-hidden="true" />{translate(thai, "plannerClient", "applyToOtherDays")}<ChevronDown className="details-chevron" aria-hidden="true" /></summary>
                <p className="field-hint">{translate(thai, "plannerClient", "thisReplacesAttendanceOnTheDaysYouSelect")}</p>
                <Button type="button" variant="ghost" className="text-action" disabled={busy} onClick={() => {
                  const allSelected = dayAttendanceDraft.extraDayIds.length === trip.days.length - 1;
                  const extraDayIds = allSelected ? [] : trip.days.filter(({ id }) => id !== dayAttendanceDraft.dayId).map(({ id }) => id);
                  setDayAttendanceDraft({ ...dayAttendanceDraft, extraDayIds });
                }}>{dayAttendanceDraft.extraDayIds.length === trip.days.length - 1
                  ? (translate(thai, "plannerClient", "clearDays"))
                  : (translate(thai, "plannerClient", "selectAllOtherDays"))}</Button>
                {trip.days.filter(({ id }) => id !== dayAttendanceDraft.dayId).map((day) => <label className="check-row" key={day.id}>
                  <Checkbox disabled={busy} checked={dayAttendanceDraft.extraDayIds.includes(day.id)} onCheckedChange={(checked) => {
                    const extraDayIds = checked === true ? [...dayAttendanceDraft.extraDayIds, day.id] : dayAttendanceDraft.extraDayIds.filter((id) => id !== day.id);
                    setDayAttendanceDraft({ ...dayAttendanceDraft, extraDayIds });
                  }} />
                  <span>{formatDay(day.date, locale, { weekday: "short", month: "short", day: "numeric" })}{day.title && ` · ${day.title}`}</span>
                </label>)}
              </details>}
            </div>
            <div className="app-dialog-footer">
              <DialogClose asChild><Button variant="outline" disabled={busy}>{translate(thai, "plannerClient", "cancel")}</Button></DialogClose>
              <Button disabled={busy} onClick={async () => {
                const day = trip.days.find(({ id }) => id === dayAttendanceDraft.dayId);
                if (!day) return;
                setBusy(true);
                try {
                  const { extraDayIds, ids } = dayAttendanceDraft;
                  const result = await saveAttendance(trip.id, [day.id, ...extraDayIds], ids);
                  if (result.ok) {
                    toast({ kind: "success", message: translate(locale, "plannerClient", "attendanceSaved") });
                    setDayAttendanceDraft(null);
                    router.refresh();
                  } else toast({ kind: "error", message: localizeUserMessage(result.error ?? translate(locale, "plannerClient", "couldNotSaveAttendance"), locale, translate(locale, "plannerClient", "couldNotSaveAttendance")) ?? translate(locale, "plannerClient", "couldNotSaveAttendance") });
                } catch {
                  toast({ kind: "error", message: translate(locale, "plannerClient", "couldNotSaveAttendanceTryAgain") });
                } finally {
                  setBusy(false);
                }
              }}>{busy ? (translate(thai, "plannerClient", "saving")) : dayAttendanceDraft.extraDayIds.length > 0
                ? translate(locale, "plannerClient", "saveDays", { count: dayAttendanceDraft.extraDayIds.length + 1 })
                : (translate(thai, "plannerClient", "save"))}</Button>
            </div>
          </>}
        </AppDialog>
      </Dialog>

      <Dialog open={Boolean(moveStopDraft)} onOpenChange={(open) => { if (!open && !orderSaving) setMoveStopDraft(null); }}>
        <AppDialog title={translate(thai, "plannerClient", "moveStop")} icon={<MapPin />} description={moveStopDraft?.item.title} closeLabel={translate(thai, "plannerClient", "close")} closeDisabled={orderSaving}>
          {moveStopDraft && <>
            <div className="app-dialog-body move-stop-body">
              <label className="planner-field" htmlFor="move-stop-day">{translate(thai, "plannerClient", "destinationDay")}</label>
              <Select disabled={orderSaving} value={moveStopDraft.destination} onValueChange={(destination) => setMoveStopDraft({ ...moveStopDraft, destination })}>
                <SelectTrigger id="move-stop-day"><SelectValue placeholder={translate(thai, "plannerClient", "chooseADay")} /></SelectTrigger>
                <SelectContent>{trip.days.filter(({ id }) => id !== moveStopDraft.item.dayId).map((day) =>
                  <SelectItem key={day.id} value={day.id}>{formatDay(day.date, locale)}{day.title ? ` · ${day.title}` : ""}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="app-dialog-footer">
              <DialogClose asChild><Button type="button" variant="outline" disabled={orderSaving}>{translate(thai, "plannerClient", "cancel")}</Button></DialogClose>
              <Button type="button" disabled={!moveStopDraft.destination || orderSaving} onClick={() => void moveStop(moveStopDraft.item.id, moveStopDraft.destination)}>{orderSaving ? (translate(thai, "plannerClient", "moving")) : (translate(thai, "plannerClient", "moveStop"))}</Button>
            </div>
          </>}
        </AppDialog>
      </Dialog>

      {jsonOpen && <PlanJsonEditor trip={trip} locale={locale} onClose={() => setJsonOpen(false)} />}

      <PlannerEditor trip={trip} locale={locale} editor={editor} selectedDayId={selectedDayId} canEdit={canEdit} onClose={() => setEditor(null)} onSaved={refreshAfterSave} />

      {datesOpen && <TripDatesDialog tripId={trip.id} days={trip.days} locale={locale} onClose={() => setDatesOpen(false)} onSaved={(dayId) => {
        selectDay(dayId);
        setDatesOpen(false);
        router.refresh();
      }} />}

      <Dialog open={Boolean(moveBookingId)} onOpenChange={(open) => { if (!open && !busy) { setMoveBookingId(null); setMoveMissingDates(null); } }}>
        <AppDialog title={translate(thai, "plannerClient", "moveBookingDates")} icon={<CalendarRange />}
          description={trip.bookings.find(({ id }) => id === moveBookingId)?.title} closeLabel={translate(thai, "plannerClient", "close")} closeDisabled={busy}>
          {(() => {
            const booking = trip.bookings.find((entry) => entry.id === moveBookingId);
            if (!booking) return null;
            const shiftedEnd = moveStartDate ? addCalendarDays(moveStartDate, daysBetween(booking.startDate, booking.endDate)) : booking.endDate;
            return <>
              <div className="app-dialog-body move-booking-body">
              <label className="planner-field"><span>{translate(thai, "plannerClient", "newStartDate")}</span><Input type="date" value={moveStartDate} disabled={busy} onChange={(event) => { setMoveStartDate(event.target.value); setMoveMissingDates(null); }} /></label>
              <div className="move-preview"><span>{translate(thai, "plannerClient", "newEndDate")}</span><strong>{shiftedEnd ? formatDay(shiftedEnd, locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : (translate(thai, "plannerClient", "chooseAStartDate"))}</strong></div>
              {moveMissingDates && <div className="confirmation-panel"><strong>{translate(locale, "plannerClient", "moveAddsDays", { count: moveMissingDates.length })}</strong><span>{moveMissingDates.map((date) => formatDay(date, locale, { month: "short", day: "numeric", year: "numeric" })).join(" · ")}</span></div>}
              </div>
              <div className="app-dialog-footer"><DialogClose asChild><Button type="button" variant="outline" disabled={busy}>{translate(thai, "plannerClient", "cancel")}</Button></DialogClose><Button type="button" disabled={busy || !moveStartDate} onClick={() => void submitBookingMove(Boolean(moveMissingDates))}>{busy ? (translate(thai, "plannerClient", "moving")) : moveMissingDates ? (translate(thai, "plannerClient", "addDaysAndMove")) : (translate(thai, "plannerClient", "moveBooking"))}</Button></div>
            </>;
          })()}
        </AppDialog>
      </Dialog>
    </main>
  );
}
