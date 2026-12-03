import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CalendarDays, ListChecks, MapPin, Plus, Share2, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/action-dialog";
import { AppHeader } from "@/components/app-header";
import { TripCover } from "@/components/trip-cover";
import { TravelIllustration } from "@/components/travel-illustration";
import { MapLink } from "@/components/map-link";
import { getCurrentAccount } from "@/lib/accounts";
import { getLocale, getMessages } from "@/lib/locale";
import { getPrismaClient } from "@/lib/prisma";
import { DEFAULT_TRIP_CURRENCY } from "@/lib/currency";
import { CurrencyPicker } from "@/components/currency-picker";
import { AiPlannerButton } from "./[tripId]/ai-planner";
import { TripLibraryOptions } from "./[tripId]/plan-json-editor";
import { createTrip, shareTrip } from "./actions";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const instant = false;

export default async function TripsPage({ searchParams }: { searchParams: Promise<{ error?: string; new?: string }> }) {
  const user = await getCurrentAccount();
  if (!user) redirect("/login");
  const { error, new: newTrip } = await searchParams;

  const canCreate = user.role !== "VIEWER";
  const locale = await getLocale();
  const t = getMessages(locale);
  const db = getPrismaClient();
  const trips = await db.trip.findMany({
    where: canCreate ? { ownerId: user.id } : { shares: { some: { userId: user.id } } },
    include: { owner: { select: { name: true } }, _count: { select: { days: true, travelers: true } } },
    orderBy: { updatedAt: "desc" },
  });
  const viewers = !canCreate ? [] : await db.user.findMany({ where: { role: "VIEWER", id: { not: user.id } }, select: { email: true }, orderBy: { email: "asc" } });
  const formatDates = (start: Date | null, end: Date | null) => {
    if (!start && !end) return null;
    const short = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
    const withYear = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    if (start && end && start.toISOString().slice(0, 10) !== end.toISOString().slice(0, 10)) {
      const from = start.getUTCFullYear() === end.getUTCFullYear() ? short.format(start) : withYear.format(start);
      return `${from} – ${withYear.format(end)}`;
    }
    return withYear.format(start ?? end!);
  };

  return (
    <div className="trips-page">
      <AppHeader language={locale} page="trips" account={user} />
      <main className="trips-content">
        {error && <p className="system-notice" role="alert">{error === "share_target" ? "Choose an existing view-only account to share this trip with." : error === "read_only" ? "View-only accounts cannot create or share trips." : error === "forbidden" ? "You can only share trips you created." : "Check the trip details and try again."}</p>}
        <div className="workspace-heading trip-library-heading">
          <div className="trip-library-heading-copy">
            <h1>{canCreate ? t.myTrips : t.sharedTrips}</h1>
            <p>{canCreate ? t.tripsIntro : (locale === "th" ? "เปิดแผนการเดินทางที่คนอื่นแชร์ให้คุณ" : "Open a trip someone has shared with you.")}</p>
          </div>
          {canCreate && <div className="trip-library-actions"><AiPlannerButton locale={locale} variant="secondary" className="trip-library-ai-trigger" /><ActionDialog
            key={newTrip ?? "list"}
            initialOpen={newTrip === "1"}
            trigger={<Button className="new-trip-trigger"><Plus aria-hidden="true" /> {t.newTrip}</Button>}
            title={locale === "th" ? "สร้างทริปใหม่" : "Create a trip"}
            description={locale === "th" ? "ตั้งชื่อทริป แล้วค่อยเพิ่มรายละเอียด" : "Name the trip. Add details later."}
            action={createTrip}
            submit={locale === "th" ? "สร้างทริป" : "Create trip"}
          >
            <div className="trip-create-form">
              <label className="app-field"><span>{locale === "th" ? "ชื่อทริป" : "Trip name"}</span><Input name="title" placeholder={locale === "th" ? "เช่น หนึ่งสัปดาห์ในเกียวโต" : "A week in Kyoto"} required maxLength={100} /></label>
              <label className="app-field"><span>{locale === "th" ? "จุดหมาย" : "Destination"} <small>{locale === "th" ? "ไม่บังคับ" : "Optional"}</small></span><Input name="location" placeholder="Kyoto, Japan" maxLength={100} /></label>
              <div className="form-row">
                <label className="app-field"><span>{locale === "th" ? "วันเริ่มต้น" : "Start date"} <small>{locale === "th" ? "ไม่บังคับ" : "Optional"}</small></span><Input name="startsOn" type="date" /></label>
                <label className="app-field"><span>{locale === "th" ? "วันสิ้นสุด" : "End date"} <small>{locale === "th" ? "ไม่บังคับ" : "Optional"}</small></span><Input name="endsOn" type="date" /></label>
              </div>
              <label className="app-field"><span>{locale === "th" ? "ลิงก์ภาพปก" : "Cover image URL"} <small>{locale === "th" ? "ไม่บังคับ" : "Optional"}</small></span><Input name="coverImageUrl" type="url" placeholder="https://…" maxLength={1000} /></label>
              <div className="app-field">
                <label htmlFor="new-trip-currency">{locale === "th" ? "สกุลเงินเริ่มต้น" : "Default currency"}</label>
                <CurrencyPicker id="new-trip-currency" defaultValue={locale === "th" ? "THB" : DEFAULT_TRIP_CURRENCY} locale={locale} aria-describedby="new-trip-currency-hint" />
                <small id="new-trip-currency-hint">{locale === "th" ? "ใช้กับค่าใช้จ่ายใหม่ แต่ละรายการเปลี่ยนสกุลเงินได้" : "For new costs. Each cost can use another currency."}</small>
              </div>
            </div>
          </ActionDialog><TripLibraryOptions
            label={locale === "th" ? "นำเข้า JSON" : "Import JSON"}
            optionsLabel={locale === "th" ? "ตัวเลือกทริปเพิ่มเติม" : "More trip options"}
          /></div>}
        </div>
        {trips.length ? <section className="trip-list" aria-label={canCreate ? t.myTrips : t.sharedTrips}>
          {trips.map((trip) => {
            const dates = formatDates(trip.startsOn, trip.endsOn);
            const days = trip._count.days;
            const travelers = trip._count.travelers;
            return <article className="trip-row" key={trip.id}>
            <Link className="trip-row-link" href={`/trips/${trip.id}`}>
              <TripCover src={trip.coverImageUrl} />
              <span className="trip-details">
                <strong>{trip.title}</strong>
                {!trip.location && !canCreate && <span className="trip-detail-line">{locale === "th" ? "แชร์โดย" : "Shared by"} {trip.owner.name}</span>}
                {dates && <span className="trip-detail-line"><CalendarDays size={14} aria-hidden="true" /><span>{dates}</span></span>}
                {(days > 0 || travelers > 0) && <span className="trip-row-count">
                  {days > 0 && <span title={locale === "th" ? `${days} วัน` : `${days} ${days === 1 ? "day" : "days"}`}><ListChecks size={14} aria-hidden="true" />{locale === "th" ? `${days} วัน` : `${days} ${days === 1 ? "day" : "days"}`}</span>}
                  {travelers > 0 && <span title={locale === "th" ? `ผู้ร่วมทริป ${travelers} คน` : `${travelers} ${travelers === 1 ? "traveler" : "travelers"}`}><UsersRound size={14} aria-hidden="true" />{locale === "th" ? `${travelers} คน` : `${travelers} ${travelers === 1 ? "traveler" : "travelers"}`}</span>}
                </span>}
              </span>
              <span className="trip-row-arrow"><ArrowRight size={17} aria-hidden="true" /></span>
            </Link>
            {trip.location && <span className="trip-row-destination"><MapPin size={14} aria-hidden="true" /><MapLink location={trip.location} locale={locale} /></span>}
            {canCreate && <ActionDialog
              trigger={<Button className="trip-share-trigger" variant="ghost" size="icon" aria-label={`${locale === "th" ? "แชร์" : "Share"} ${trip.title}`}><Share2 aria-hidden="true" /></Button>}
              title={`Share ${trip.title}`}
              description="Share as view-only."
              action={shareTrip}
              submit={viewers.length ? "Share trip" : undefined}
            >
              <input type="hidden" name="tripId" value={trip.id} />
              {viewers.length ? <div className="app-field">
                <label htmlFor={`share-${trip.id}`}>Viewer</label>
                <Select name="email" required>
                  <SelectTrigger id={`share-${trip.id}`}><SelectValue placeholder="Choose a viewer" /></SelectTrigger>
                  <SelectContent>{viewers.map((viewer) => <SelectItem key={viewer.email} value={viewer.email}>{viewer.email}</SelectItem>)}</SelectContent>
                </Select>
              </div> : <p className="text-muted-foreground">There are no view-only accounts available yet.</p>}
            </ActionDialog>}
          </article>;
          })}
        </section> : <div className="empty-trips">
          <TravelIllustration variant="map" className="empty-state-art" />
          <div><h2>{canCreate ? t.nextTrip : t.sharedTrips}</h2><p>{canCreate ? (locale === "th" ? "เพิ่มวันและจุดแวะแรกได้เลย" : "Add your first day and stops.") : t.sharedTripsEmpty}</p></div>
        </div>}
      </main>
    </div>
  );
}
