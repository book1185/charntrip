"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { ArrowUpRight, BedDouble, CalendarDays, ChevronDown, Plus, Route, SearchX, SlidersHorizontal, Tag, Ticket, Users, Utensils, Wallet } from "lucide-react";
import { AttachedFiles } from "@/components/file-attachments-field";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatAmount, formatMoney, statusName, toCents } from "./planner-money";
import type { EditorState, MoneyEntryRecord, TripRecord } from "./types";

type BudgetProps = {
  trip: TripRecord;
  locale: string;
  canEdit: boolean;
  onEdit: (trigger: HTMLButtonElement, editor: EditorState) => void;
  onDelete: (id: string, title: string) => void;
  onViewSource: (entry: MoneyEntryRecord) => void;
};

const costCategories = {
  LODGING: ["Lodging", BedDouble, "ที่พัก"],
  TRANSPORT: ["Transport", Route, "เดินทาง"],
  FOOD: ["Food", Utensils, "อาหาร"],
  ACTIVITIES: ["Activities", Ticket, "กิจกรรม"],
  OTHER: ["Other", Wallet, "อื่น ๆ"],
} as const;

function categoryDetails(category: string) {
  return costCategories[category as keyof typeof costCategories] ?? costCategories.OTHER;
}

function categoryLabel(category: string, locale: string) {
  const details = categoryDetails(category);
  return locale === "th" ? details[2] : details[0];
}

function budgetCopy(locale: string) {
  return locale === "th" ? {
    budget: "งบประมาณ", addCost: "เพิ่มค่าใช้จ่าย", total: "ยอดรวมทริป", actual: "จริง", estimated: "ประมาณการ",
    costs: "ค่าใช้จ่าย", filter: "ตัวกรอง", currency: "สกุลเงิน", allCurrencies: "ทุกสกุล",
    traveler: "ผู้ร่วมทริป", everyone: "ทุกคน", category: "ประเภท", allCategories: "ทุกประเภท",
    status: "สถานะ", anyStatus: "ทุกสถานะ", from: "ตั้งแต่", to: "ถึง", clear: "ล้าง",
    noMatches: "ไม่พบค่าใช้จ่าย", adjustFilters: "ลองเปลี่ยนหรือล้างตัวกรอง", breakdown: "สรุป",
    byDay: "รายวัน", byCategory: "ตามประเภท", byTraveler: "ตามผู้ร่วมทริป", tripWide: "ทั้งทริป",
    noCosts: "ยังไม่มีค่าใช้จ่าย", addFirstCost: "เพิ่มรายการแรกได้เลย",
    payments: "การชำระเงิน", paid: "จ่ายแล้ว", remaining: "คงเหลือ", overpaid: "เกินยอด", paidBy: "จ่ายโดย",
    personal: "ส่วนตัว", tripTotal: "ไม่แบ่งรายคน", splitPending: "รอแบ่ง",
    edit: "แก้ไข", delete: "ลบ",
  } : {
    budget: "Budget", addCost: "Add cost", total: "Trip total", actual: "Actual", estimated: "Estimated",
    costs: "Costs", filter: "Filters", currency: "Currency", allCurrencies: "All currencies",
    traveler: "Traveler", everyone: "Everyone", category: "Category", allCategories: "All categories",
    status: "Status", anyStatus: "Any status", from: "From", to: "To", clear: "Clear",
    noMatches: "No costs found", adjustFilters: "Change or clear filters.", breakdown: "Breakdown",
    byDay: "By day", byCategory: "By category", byTraveler: "By traveler", tripWide: "Trip-wide",
    noCosts: "No costs yet", addFirstCost: "Add your first cost here.",
    payments: "Payments", paid: "Paid", remaining: "Remaining", overpaid: "Overpaid", paidBy: "Paid by",
    personal: "Personal", tripTotal: "Not split by traveler", splitPending: "Split pending",
    edit: "Edit", delete: "Delete",
  };
}

function buildCostRows(trip: TripRecord) {
  const travelers = new Map(trip.travelers.map(({ id, name }) => [id, name]));
  const bookings = new Map(trip.bookings.map((booking) => [booking.id, booking]));
  const days = new Map(trip.days.map((day) => [day.id, day]));
  const daysByDate = new Map(trip.days.map((day) => [day.date, day]));
  const stops = new Map(trip.days.flatMap((day) => day.items.map((stop) => [stop.id, { day, stop }] as const)));

  return trip.moneyEntries.map((entry) => {
    const booking = entry.bookingId ? bookings.get(entry.bookingId) : undefined;
    const linkedStop = entry.itemId ? stops.get(entry.itemId) : undefined;
    const day = linkedStop?.day ?? (booking ? daysByDate.get(booking.startDate) : undefined) ?? (entry.dayId ? days.get(entry.dayId) : undefined);
    const amount = toCents(entry.amount);
    let shares = entry.scope === "REFERENCE" ? [] : entry.shares.map((share) => ({
      travelerId: share.travelerId, name: share.travelerName, cents: toCents(share.amount),
    }));

    if (entry.followsContext && entry.scope === "SHARED") {
      const participantIds = booking?.travelerIds ??
        (linkedStop && linkedStop.stop.attendanceMode !== "FOLLOW_DAY" ? linkedStop.stop.travelerIds : day?.travelerIds) ?? [];
      const currentIds = [...participantIds].sort().filter((id) => travelers.has(id));
      shares = currentIds.map((id, index) => ({
        travelerId: id,
        name: travelers.get(id)!,
        cents: Math.floor(amount / currentIds.length) + Number(index < amount % currentIds.length),
      }));
    }

    return {
      entry, amount, shares,
      source: booking ? "booking" : linkedStop ? "stop" : day ? "day" : null,
      bookingCancelled: booking?.status === "CANCELLED",
      linkedTitle: booking?.title ?? linkedStop?.stop.title ?? day?.title ?? null,
      date: linkedStop?.day.date ?? booking?.startDate ?? entry.dayDate ?? day?.date ?? null,
      status: entry.scope === "REFERENCE" ? "REFERENCE" : entry.stage === "ESTIMATE" ? "ESTIMATE" : entry.paymentStatus,
    };
  }).sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999") || a.entry.title.localeCompare(b.entry.title));
}

type CostRow = ReturnType<typeof buildCostRows>[number];
type Totals = Map<string, { actual?: number; estimate?: number }>;

function addTotal(totals: Totals, row: CostRow, cents: number) {
  const code = row.entry.currency;
  const total = totals.get(code) ?? {};
  const stage = row.entry.stage === "ESTIMATE" ? "estimate" : "actual";
  total[stage] = (total[stage] ?? 0) + cents;
  totals.set(code, total);
}

function FilterSelect({ label, value, onChange, children, anyLabel }: {
  label: string; value: string; onChange: (value: string) => void; children: ReactNode; anyLabel: string;
}) {
  const id = useId();
  const any = "__all__";
  return <label htmlFor={id} className="ledger-filter-field">
    <span>{label}</span>
    <Select value={value || any} onValueChange={(next) => onChange(next === any ? "" : next)}>
      <SelectTrigger id={id} aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent><SelectItem value={any}>{anyLabel}</SelectItem>{children}</SelectContent>
    </Select>
  </label>;
}

function CostDetails({ row, locale, canEdit, onEdit, onDelete, onViewSource }: Omit<BudgetProps, "trip"> & { row: CostRow }) {
  const { entry, amount, shares } = row;
  const money = (cents: number) => formatMoney(cents, entry.currency, locale);
  const paid = entry.payments.reduce((sum, payment) => sum + toCents(payment.amount), 0);
  const unsplit = amount - shares.reduce((sum, share) => sum + share.cents, 0);
  const thai = locale === "th";
  const copy = budgetCopy(locale);
  const date = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  return <div className="ledger-details">
    {entry.scope === "REFERENCE" ? null : <>
      {shares.length ? <section>
        <h4>{entry.scope === "PERSONAL" ? copy.personal : (thai ? "ส่วนแบ่งรายคน" : "Split by traveler")}</h4>
        <dl>
          {shares.map((share) => <div key={share.travelerId}><dt>{share.name}</dt><dd>{money(share.cents)}</dd></div>)}
          {unsplit > 0 && <div><dt>{thai ? "ยอดที่ยังไม่ได้แบ่ง" : "Not yet split"}</dt><dd>{money(unsplit)}</dd></div>}
        </dl>
      </section> : <section>
        <p className="ledger-scope-note">{entry.scope === "PERSONAL" ? copy.personal : entry.splitMode === "UNASSIGNED" && !entry.followsContext ? copy.tripTotal : copy.splitPending}</p>
        {entry.followsContext && (entry.bookingId || entry.itemId || entry.dayId) && (
          <p>{thai ? "เลือกผู้ร่วมทริปเพื่อแบ่งค่าใช้จ่าย" : "Split after adding travelers."}</p>
        )}
      </section>}
    </>}
    {entry.payments.length > 0 ? <section>
        <h4>{copy.payments}</h4>
        <dl>
          {entry.payments.map((payment, index) => <div key={index}>
            <dt>{payment.payerName ?? (thai ? `การชำระเงินครั้งที่ ${index + 1}` : `Payment ${index + 1}`)}{payment.paidAt && <small>{date.format(new Date(payment.paidAt + "T00:00:00Z"))}</small>}{payment.note && <small>{payment.note}</small>}</dt>
            <dd>{money(toCents(payment.amount))}</dd>
          </div>)}
          <div><dt>{copy.paid}</dt><dd>{money(paid)}</dd></div>
          {paid !== amount && <div><dt>{paid < amount ? copy.remaining : copy.overpaid}</dt><dd>{money(Math.abs(amount - paid))}</dd></div>}
        </dl>
    </section> : entry.payerName && <p>{copy.paidBy} {entry.payerName}</p>}
    <AttachedFiles attachments={entry.attachments} />
    {(canEdit || row.source) && <div className="ledger-details-actions">
      {row.source && <Button type="button" variant="outline" className="ledger-source-action" onClick={() => onViewSource(entry)}>
        <ArrowUpRight aria-hidden="true" />{thai ? (row.source === "booking" ? "ดูการจอง" : "ดูแผนเที่ยว") : (row.source === "booking" ? "View booking" : "View in itinerary")}
      </Button>}
      {canEdit && <>
        <Button type="button" variant="ghost" className="ledger-edit-action" onClick={(event) => onEdit(event.currentTarget, { kind: "money", entry })}>{copy.edit}</Button>
        <Button type="button" variant="ghost" className="ledger-delete-action text-destructive" onClick={() => onDelete(entry.id, entry.title)}>{copy.delete}</Button>
      </>}
    </div>}
  </div>;
}

function Breakdown({ title, groups, locale, labelFor = (key) => key, icon: Icon }: {
  title: string; groups: Map<string, Totals>; locale: string; labelFor?: (key: string) => string; icon: typeof CalendarDays;
}) {
  if (!groups.size) return null;
  return <section className="ledger-breakdown">
    <h4><Icon size={15} aria-hidden="true" />{title}</h4>
    <dl>{[...groups].map(([key, totals]) => <div key={key}>
      <dt>{labelFor(key)}</dt>
      <dd>{[...totals].map(([code, { actual, estimate }]) => <span key={code}>
        {actual !== undefined && <strong>{formatMoney(actual, code, locale)}</strong>}
        {estimate !== undefined && <small>{formatMoney(estimate, code, locale)} {locale === "th" ? "ประมาณ" : "est."}</small>}
      </span>)}</dd>
    </div>)}</dl>
  </section>;
}

const emptyFilters = { traveler: "", category: "", status: "", from: "", to: "" };

export function PlannerBudget({ trip, locale, canEdit, onEdit, onDelete, onViewSource }: BudgetProps) {
  const copy = budgetCopy(locale);
  const rows = useMemo(() => buildCostRows(trip), [trip]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState(emptyFilters);
  const filterPanelId = useId();
  const currencies = [...new Set(rows.map(({ entry }) => entry.currency))].sort();
  const categories = [...new Set(rows.map(({ entry }) => entry.category))];
  const statuses = [...new Set(rows.map(({ status }) => status))];
  const currency = currencies.includes(selectedCurrency) ? selectedCurrency : "";
  if (currency !== selectedCurrency) setSelectedCurrency(currency);
  const category = categories.includes(filters.category) ? filters.category : "";
  const status = statuses.includes(filters.status) ? filters.status : "";
  const traveler = trip.travelers.some(({ id }) => id === filters.traveler) ? filters.traveler : "";
  if (category !== filters.category || status !== filters.status || traveler !== filters.traveler) {
    setFilters({ ...filters, category, status, traveler });
  }
  const activeFilters = Object.values(filters).filter(Boolean).length + Number(Boolean(currency));
  const visibleRows = rows.filter((row) =>
    (!currency || row.entry.currency === currency)
    && (!filters.traveler || row.shares.some(({ travelerId }) => travelerId === filters.traveler))
    && (!filters.category || row.entry.category === filters.category)
    && (!filters.status || row.status === filters.status)
    && (!filters.from || (row.date !== null && row.date >= filters.from))
    && (!filters.to || (row.date !== null && row.date <= filters.to))
  );
  const totals: Totals = new Map();
  for (const row of rows) {
    if (row.entry.scope !== "REFERENCE") addTotal(totals, row, row.amount);
  }
  const orderedTotals = [...totals].sort(([a], [b]) => Number(b === trip.currency) - Number(a === trip.currency) || a.localeCompare(b));
  const hasActual = [...totals.values()].some(({ actual }) => actual !== undefined);
  const hasEstimates = [...totals.values()].some(({ estimate }) => estimate !== undefined);
  const onlyEstimates = hasEstimates && !hasActual;
  const showBothStages = hasActual && hasEstimates;
  const date = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const formatDate = (key: string) => date.format(new Date(key + "T00:00:00Z"));

  const byCategory = new Map<string, Totals>();
  const byDay = new Map<string, Totals>();
  const byTraveler = new Map<string, Totals>();
  const travelerNames = new Map(trip.travelers.map(({ id, name }) => [id, name]));
  function groupTotal(groups: Map<string, Totals>, key: string, row: CostRow, cents: number) {
    const group = groups.get(key) ?? new Map();
    addTotal(group, row, cents);
    groups.set(key, group);
  }
  for (const row of visibleRows) {
    if (row.entry.scope === "REFERENCE") continue;
    const shares = row.shares.filter(({ travelerId }) => !filters.traveler || travelerId === filters.traveler);
    const amount = filters.traveler ? shares.reduce((sum, share) => sum + share.cents, 0) : row.amount;
    groupTotal(byCategory, row.entry.category, row, amount);
    groupTotal(byDay, row.date ?? "", row, amount);
    for (const share of shares) groupTotal(byTraveler, share.travelerId, row, share.cents);
  }

  const updateFilter = (key: keyof typeof filters) => (value: string) => setFilters((current) => ({ ...current, [key]: value }));

  return <>
    <div className="section-heading-row section-heading-divider"><h2>{copy.budget}</h2>{canEdit && <Button onClick={(event) => onEdit(event.currentTarget, { kind: "money" })}><Plus size={16} />{copy.addCost}</Button>}</div>
    {totals.size > 0 && <section className="ledger-totals" aria-label={copy.total}>
      <div className={`ledger-totals-heading${showBothStages ? " ledger-totals-both" : ""}`}>
        <h3>{copy.total}</h3>
        <span>{onlyEstimates ? copy.estimated : copy.actual}</span>
        {showBothStages && <span>{copy.estimated}</span>}
      </div>
      {orderedTotals.map(([code, { actual, estimate }]) => <div key={code} className={`ledger-total${showBothStages ? " ledger-totals-both" : ""}`}>
        <strong>{code}</strong>
        <strong>{(onlyEstimates ? estimate : actual) === undefined ? "—" : formatAmount((onlyEstimates ? estimate : actual)!, locale)}</strong>
        {showBothStages && <strong>{estimate === undefined ? "—" : formatAmount(estimate, locale)}</strong>}
      </div>)}
    </section>}

    {rows.length ? <>
      <section className="ledger-costs" aria-label={copy.costs}>
        <header className="ledger-toolbar">
          <div><h3>{copy.costs}</h3><span>{visibleRows.length}{visibleRows.length !== rows.length && ` / ${rows.length}`}</span></div>
          <div className="ledger-toolbar-actions">
            <Button type="button" variant="ghost" aria-label={activeFilters ? `${copy.filter}: ${activeFilters}` : copy.filter}
              aria-expanded={filtersOpen} aria-controls={filterPanelId} onClick={() => setFiltersOpen(!filtersOpen)}>
              <SlidersHorizontal size={16} aria-hidden="true" /><span>{copy.filter}</span>{activeFilters > 0 && <span className="ledger-filter-count">{activeFilters}</span>}
            </Button>
          </div>
        </header>
        <div id={filterPanelId} className="ledger-filters" hidden={!filtersOpen}>
            {currencies.length > 1 && <FilterSelect label={copy.currency} value={currency} onChange={setSelectedCurrency} anyLabel={copy.allCurrencies}>
              {currencies.map((code) => <SelectItem key={code} value={code}>{code}</SelectItem>)}
            </FilterSelect>}
            {trip.travelers.length > 0 && <FilterSelect label={copy.traveler} value={filters.traveler} onChange={updateFilter("traveler")} anyLabel={copy.everyone}>
              {trip.travelers.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
            </FilterSelect>}
            <FilterSelect label={copy.category} value={filters.category} onChange={updateFilter("category")} anyLabel={copy.allCategories}>
              {categories.map((category) => <SelectItem key={category} value={category}>{categoryLabel(category, locale)}</SelectItem>)}
            </FilterSelect>
            <FilterSelect label={copy.status} value={filters.status} onChange={updateFilter("status")} anyLabel={copy.anyStatus}>
              {statuses.map((status) => <SelectItem key={status} value={status}>{statusName(status)}</SelectItem>)}
            </FilterSelect>
            <label className="ledger-filter-field"><span>{copy.from}</span><Input type="date" value={filters.from} onChange={(event) => updateFilter("from")(event.target.value)} /></label>
            <label className="ledger-filter-field"><span>{copy.to}</span><Input type="date" value={filters.to} onChange={(event) => updateFilter("to")(event.target.value)} /></label>
            {activeFilters > 0 && <Button variant="ghost" onClick={() => { setFilters(emptyFilters); setSelectedCurrency(""); }}>{copy.clear}</Button>}
        </div>
        <div className="ledger-list">
          {visibleRows.map((row) => {
            const { entry } = row;
            const expanded = expandedId === entry.id;
            const [, Icon] = categoryDetails(entry.category);
            const selectedShare = row.shares.find(({ travelerId }) => travelerId === filters.traveler);
            const linkedTitle = row.linkedTitle !== entry.title ? row.linkedTitle : null;
            return <article key={entry.id}>
              <button type="button" className="ledger-cost-row" aria-expanded={expanded} onClick={() => setExpandedId(expanded ? null : entry.id)}>
                <Icon size={18} className="ledger-cost-icon" data-category={entry.category} aria-hidden="true" />
                <span className="ledger-cost-name"><span className="ledger-cost-heading"><strong>{entry.title}</strong><span className="ledger-cost-category" data-category={entry.category}>{categoryLabel(entry.category, locale)}</span></span>{(row.date || linkedTitle || row.bookingCancelled) && <small className="ledger-cost-subtitle">
                  {row.date && <span className="ledger-cost-date">{formatDate(row.date)}</span>}
                  {linkedTitle && <span className="ledger-cost-link" title={linkedTitle}>{linkedTitle}</span>}
                  {row.bookingCancelled && <span className="ledger-cost-cancelled">{locale === "th" ? "การจองถูกยกเลิก" : "Booking cancelled"}</span>}
                </small>}</span>
                <span className="ledger-cost-amount"><strong>{formatMoney(selectedShare?.cents ?? row.amount, entry.currency, locale)}</strong><small><span className={`cost-state cost-state--${row.status.toLowerCase()}`}>{statusName(row.status)}</span></small></span>
                <ChevronDown size={15} className="ledger-row-chevron" aria-hidden="true" />
              </button>
              {expanded && <CostDetails row={row} locale={locale} canEdit={canEdit} onEdit={onEdit} onDelete={onDelete} onViewSource={onViewSource} />}
            </article>;
          })}
          {!visibleRows.length && <EmptyState className="ledger-empty" illustration="budget" variant="centered" icon={SearchX}
            title={copy.noMatches} description={copy.adjustFilters}
            action={activeFilters > 0 && <Button type="button" variant="outline" onClick={() => { setFilters(emptyFilters); setSelectedCurrency(""); }}>{copy.clear}</Button>} />}
        </div>
      </section>
      {(byCategory.size > 0 || byDay.size > 0 || byTraveler.size > 0) && <details className="ledger-insights">
        <summary><CalendarDays size={16} aria-hidden="true" />{copy.breakdown}<ChevronDown size={16} aria-hidden="true" /></summary>
        <div>
          <Breakdown title={copy.byDay} groups={byDay} locale={locale} labelFor={(key) => key ? formatDate(key) : copy.tripWide} icon={CalendarDays} />
          <Breakdown title={copy.byCategory} groups={byCategory} locale={locale} labelFor={(category) => categoryLabel(category, locale)} icon={Tag} />
          <Breakdown title={copy.byTraveler} groups={byTraveler} locale={locale} labelFor={(id) => travelerNames.get(id) ?? copy.traveler} icon={Users} />
        </div>
      </details>}
    </> : <EmptyState className="ledger-empty budget-empty-state" illustration="budget" variant="centered" icon={Wallet}
      title={copy.noCosts} description={copy.addFirstCost} />}
  </>;
}
