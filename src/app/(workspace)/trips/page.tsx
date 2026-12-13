import { Suspense } from "react";
import { translate } from "@/lib/messages";
import { redirect } from "next/navigation";
import Link from "next/link";
import { CalendarDays, ChevronDown, Clock, MapPin, Plus, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/action-dialog";
import { WorkspaceList } from "@/components/workspace-list";
import { TripCover } from "@/components/trip-cover";
import { TravelIllustration } from "@/components/travel-illustration";
import { MapLink } from "@/components/map-link";
import { getCurrentAccount } from "@/lib/accounts";
import { getLocale, getMessages } from "@/lib/locale";
import { getPrismaClient } from "@/lib/prisma";
import { DEFAULT_TRIP_CURRENCY } from "@/lib/currency";
import { CurrencyPicker } from "@/components/currency-picker";
import { TripLibraryOptions } from "@/app/trips/[tripId]/plan-json-editor";
import { createTrip } from "@/app/trips/actions";
import { Input } from "@/components/ui/input";
import { ToastOnMount } from "@/components/ui/toast";
import { TripLibrarySkeleton } from "@/components/route-skeletons";
import { TripSharingDialog } from "@/components/trip-sharing-dialog";

export const instant = false;

async function TripsLibrary({ searchParams }: { searchParams: Promise<{ error?: string; new?: string }> }) {
  const user = await getCurrentAccount();
  if (!user) redirect("/login");
  const { error, new: newTrip } = await searchParams;

  const locale = await getLocale();
  const t = getMessages(locale);
  const copy = t.copy.workspaceTrips;
  const db = getPrismaClient();
  const trips = await db.trip.findMany({
    where: { OR: [{ ownerId: user.id }, { shares: { some: { userId: user.id } } }] },
    include: {
      owner: { select: { name: true } },
      shares: { include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" } },
      _count: { select: { days: true, travelers: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  const errorMessage = error ? copy.errors[error as keyof typeof copy.errors] ?? copy.errors.invalid : null;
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
      <main className="trips-content trips-library">
        {errorMessage && <ToastOnMount message={errorMessage} kind="error" clearParams="error" />}
        <div className="workspace-heading trip-library-heading">
          <div className="trip-library-heading-copy">
            <h1>{copy.yourTrips}</h1>
            {trips.length > 0 && <p>{t.tripsIntro}</p>}
          </div>
          <div className="trip-library-actions"><ActionDialog
            key={newTrip ?? "list"}
            initialOpen={newTrip === "1"}
            trigger={<Button className="new-trip-trigger"><Plus aria-hidden="true" /> {t.newTrip}</Button>}
            title={translate(locale === "th", "workspaceTrips", "createATrip")}
            description={translate(locale === "th", "workspaceTrips", "nameTheTripAddDetailsLater")}
            locale={locale}
            action={createTrip}
            submit={translate(locale === "th", "workspaceTrips", "createTrip")}
          >
            <div className="trip-create-form">
              <label className="app-field"><span>{translate(locale === "th", "workspaceTrips", "tripName")}</span><Input name="title" placeholder={translate(locale === "th", "workspaceTrips", "aWeekInKyoto")} required maxLength={100} /></label>
              <label className="app-field"><span>{translate(locale === "th", "workspaceTrips", "destination")} <small>{translate(locale === "th", "workspaceTrips", "optional")}</small></span><Input name="location" placeholder={translate(locale === "th", "workspaceTrips", "kyotoJapan")} maxLength={100} /></label>
              <div className="form-row">
                <label className="app-field"><span>{translate(locale === "th", "workspaceTrips", "startDate")} <small>{translate(locale === "th", "workspaceTrips", "optional")}</small></span><Input name="startsOn" type="date" /></label>
                <label className="app-field"><span>{translate(locale === "th", "workspaceTrips", "endDate")} <small>{translate(locale === "th", "workspaceTrips", "optional")}</small></span><Input name="endsOn" type="date" /></label>
              </div>
              <details className="task-options">
                <summary>{locale === "th" ? "รูปปกและสกุลเงิน" : "Cover and currency"}<ChevronDown size={16} aria-hidden="true" /></summary>
                <div className="task-options-body">
                  <label className="app-field"><span>{translate(locale === "th", "workspaceTrips", "coverImageUrl")} <small>{translate(locale === "th", "workspaceTrips", "optional")}</small></span><Input name="coverImageUrl" type="url" placeholder="https://…" maxLength={1000} /></label>
                  <div className="app-field">
                    <label htmlFor="new-trip-currency">{translate(locale === "th", "workspaceTrips", "defaultCurrency")}</label>
                    <CurrencyPicker id="new-trip-currency" defaultValue={locale === "th" ? "THB" : DEFAULT_TRIP_CURRENCY} locale={locale} aria-describedby="new-trip-currency-hint" />
                    <small id="new-trip-currency-hint">{translate(locale === "th", "workspaceTrips", "forNewCostsEachCostCanUseAnotherCurrency")}</small>
                  </div>
                </div>
              </details>
            </div>
          </ActionDialog><TripLibraryOptions
            label={translate(locale === "th", "workspaceTrips", "importJson")}
            optionsLabel={translate(locale === "th", "workspaceTrips", "moreTripOptions")}
            locale={locale}
          /></div>
        </div>
        {trips.length ? <section aria-label={copy.yourTrips}>
          <WorkspaceList className="trip-list" locale={locale} searchLabel={copy.findATrip} clearLabel={t.copy.workspaceSearch.clear} emptyLabel={copy.noMatchingTrips} entries={trips.map((trip, tripIndex) => {
            const dates = formatDates(trip.startsOn, trip.endsOn);
            const days = trip._count.days;
            const travelers = trip._count.travelers;
            const location = trip.location?.trim();
            const isOwner = trip.ownerId === user.id;
            const memberAccess = trip.shares.find(({ userId }) => userId === user.id);
            const hasFooter = days > 0 || travelers > 0 || !isOwner;
            return { id: trip.id, terms: [trip.title, trip.location ?? "", isOwner ? "" : trip.owner.name], content: <article className={`trip-row${tripIndex === 0 ? " trip-row-featured" : ""}`}>
            <Link className="trip-row-link" href={`/trips/${trip.id}`}>
              <TripCover src={trip.coverImageUrl} itineraryDays={days} />
              <div className="trip-card-copy">
                {tripIndex === 0 && <span className="trip-card-kicker">{translate(locale === "th", "workspaceTrips", "recentTrip")}</span>}
                <h2>{trip.title}</h2>
                {dates && <span className="trip-row-dates trip-detail-line">
                  <CalendarDays size={16} aria-hidden="true" />
                  <span>{dates}</span>
                </span>}
              </div>
            </Link>
            {location && (
              <div className="trip-card-destination"><MapPin size={15} aria-hidden="true" /><MapLink location={location} locale={locale} /></div>
            )}
            {hasFooter && <footer className="trip-card-meta">
              {days > 0 && <span className="trip-card-fact">
                <Clock size={15} aria-hidden="true" />
                {translate(locale, "workspaceTrips", days === 1 ? "dayCountOne" : "dayCountMany", { count: days })}
              </span>}
              {travelers > 0 && <span className="trip-card-fact">
                <UsersRound size={15} aria-hidden="true" />
                {translate(locale, "workspaceTrips", travelers === 1 ? "travelerCountOne" : "travelerCountMany", { count: travelers })}
              </span>}
              {!isOwner && <>
                <span className="trip-card-owner">{translate(locale, "workspaceTrips", "sharedBy")} {trip.owner.name}</span>
                <span className="trip-access-badge">{translate(locale, "workspaceTrips", memberAccess?.role === "COLLABORATOR" ? "collaborator" : "viewOnly")}</span>
              </>}
            </footer>}
            {isOwner && <TripSharingDialog tripId={trip.id} tripTitle={trip.title} ownerName={trip.owner.name} shares={trip.shares} locale={locale} />}
          </article> };
          })} />
        </section> : <div className="empty-trips">
          <TravelIllustration variant="map" className="empty-state-art" />
          <div><h2>{t.nextTrip}</h2><p>{translate(locale === "th", "workspaceTrips", "addYourFirstDayAndStops")}</p></div>
        </div>}
      </main>
  );
}

export default function TripsPage({ searchParams }: { searchParams: Promise<{ error?: string; new?: string }> }) {
  return <Suspense fallback={<TripLibrarySkeleton />}><TripsLibrary searchParams={searchParams} /></Suspense>;
}
