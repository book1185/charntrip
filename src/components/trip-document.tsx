import { translate } from "@/lib/messages";
import { CalendarDays, CarFront, Clock3, ExternalLink, MapPin, Paperclip, Route, Ticket, UsersRound, Wallet } from "lucide-react";
import type { AttachmentRecord, BookingRecord, LinkRecord, TripRecord } from "@/app/trips/[tripId]/types";
import { DocumentToolbar } from "@/components/trip-document-toolbar";
import { TravelIllustration } from "@/components/travel-illustration";
import { rentalEndpoints } from "@/lib/rental-booking";
import { googleMapsSearchUrl } from "@/lib/google-maps";
import { formatDriveDuration, googleMapsDrivingDirectionsUrl } from "@/lib/drive-planning";
import { decodeResourceLabel, inferResourceUrlKind, resourceDisplayLabel } from "@/lib/resource-urls";

function safeHref(value: string | null) {
  return value && /^(https?:\/\/|\/(?![\\/]))/.test(value) ? value : undefined;
}

function bookingTiming(booking: BookingRecord, dayDate: string, thai: boolean) {
  const isSingleDay = booking.startDate === booking.endDate;
  if (dayDate === booking.startDate && booking.startTime) return { label: booking.startTime, isClockTime: true };
  if (!isSingleDay && dayDate === booking.endDate && booking.endTime) return { label: booking.endTime, isClockTime: true };
  if (dayDate === booking.startDate) {
    const label = booking.kind === "STAY" ? (translate(thai, "tripDocument", "checkIn"))
      : booking.kind === "RENTAL" ? (translate(thai, "tripDocument", "pickup")) : (translate(thai, "tripDocument", "starts"));
    return { label, isClockTime: false };
  }
  if (dayDate === booking.endDate) {
    const label = booking.kind === "STAY" ? (translate(thai, "tripDocument", "checkOut"))
      : booking.kind === "RENTAL" ? (translate(thai, "tripDocument", "return")) : (translate(thai, "tripDocument", "ends"));
    return { label, isClockTime: false };
  }
  const label = booking.kind === "STAY" ? (translate(thai, "tripDocument", "stay"))
    : booking.kind === "RENTAL" ? (translate(thai, "tripDocument", "rental")) : (translate(thai, "tripDocument", "valid"));
  return { label, isClockTime: false };
}

function Resources({ links = [], attachments = [] }: { links?: LinkRecord[]; attachments?: AttachmentRecord[] }) {
  if (!links.length && !attachments.length) return null;

  return (
    <div className="document-resources">
      {links.map(link => {
        const decoded = decodeResourceLabel(link.label);
        const kind = decoded.kind === "auto" ? inferResourceUrlKind(link.url) : decoded.kind;
        const href = safeHref(link.url);
        if (!href) return null;
        const label = resourceDisplayLabel(link.label, link.url);
        if (kind === "photo") return <a className="document-resource-photo" key={link.id} href={href} target="_blank" rel="noopener noreferrer" aria-label={label || href}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="document-stop-photo" src={href} alt="" loading="lazy" />
        </a>;
        return <a className="inline-action-link document-action" key={link.id} href={href} target="_blank" rel="noopener noreferrer">
          <span>{label}</span><ExternalLink className="document-action-end" size={13} aria-hidden="true" />
        </a>;
      })}
      {attachments.map(file => (
        <a className="inline-action-link document-action" key={file.fileName} href={safeHref(file.url)} target="_blank" rel="noopener noreferrer">
      <Paperclip size={14} aria-hidden="true" /><span>{file.name}</span>
        </a>
      ))}
    </div>
  );
}

function MapAction({ location, url, label }: { location: string | null; url: string | null; label?: string }) {
  const href = safeHref(url) ?? (location ? googleMapsSearchUrl(location) : undefined);
  if (!href) return null;

  return (
    <a className="inline-action-link document-action document-map" href={href} target="_blank" rel="noopener noreferrer">
      <MapPin size={14} aria-hidden="true" /><span>{label && <strong>{label} · </strong>}{location || "Google Maps"}</span>
    </a>
  );
}

export function TripDocument({
  trip, locale, shared = false, expiresAt = null,
}: {
  trip: TripRecord;
  locale: string;
  shared?: boolean;
  expiresAt?: string | null;
}) {
  const thai = locale === "th";
  const dateLocale = locale.startsWith("th") ? "th-TH" : "en-GB";
  const dateFormat = new Intl.DateTimeFormat(dateLocale, {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
  const indexDateFormat = new Intl.DateTimeFormat(dateLocale, { day: "numeric", month: "short", timeZone: "UTC" });
  const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const date = (value: string) => dateFormat.format(new Date(`${value}T12:00:00Z`));
  const dateRange = (start: string, end: string | null) => end && end !== start ? `${date(start)} – ${date(end)}` : date(start);
  const money = (amount: string, currency: string) => `${numberFormat.format(Number(amount))} ${currency}`;
  const dayLabel = (index: number) => translate(thai, "tripDocument", "dayIndex1", { "index1": index + 1 });
  const bookingsLabel = translate(thai, "tripDocument", "bookings");
  const costsLabel = translate(thai, "tripDocument", "costs");
  const coverHref = safeHref(trip.coverImageUrl);
  const travelersById = new Map(trip.travelers.map(({ id, name }) => [id, name]));
  const bookingsById = new Map(trip.bookings.map(booking => [booking.id, booking]));
  const hasBookings = trip.bookings.length > 0;
  const hasCosts = trip.moneyEntries.length > 0;
  const navigationItems = trip.days.length + Number(hasBookings) + Number(hasCosts);

  return (
    <main className="trip-document-page" lang={locale}>
      <DocumentToolbar tripId={trip.id} tripTitle={trip.title} shared={shared} thai={thai} expiresAt={expiresAt} hasDays={trip.days.length > 0} />

      <article className="trip-document" aria-labelledby="document-title">
        <header className={`document-cover${coverHref ? " document-cover--photo" : ""}`}>
          <h1 id="document-title">{trip.title}</h1>
          <div className="document-meta">
            {trip.location && <span><MapPin size={16} aria-hidden="true" />{trip.location}</span>}
            {trip.startsOn && <span><CalendarDays size={16} aria-hidden="true" />{dateRange(trip.startsOn, trip.endsOn)}</span>}
            {trip.days.length > 1 && <span><Route size={16} aria-hidden="true" />{trip.days.length} {translate(thai, "tripDocument", "days")}</span>}
            {trip.travelers.length > 0 && <span><UsersRound size={16} aria-hidden="true" />{translate(locale, "tripDocument", trip.travelers.length === 1 ? "travelerCountOne" : "travelerCountMany", { count: trip.travelers.length })}</span>}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {coverHref && <img className="document-cover-photo" src={coverHref} alt="" />}
          <Resources attachments={trip.attachments} />
        </header>

        {navigationItems > 1 && (
          <nav className="document-index" aria-label={translate(thai, "tripDocument", "jumpToASection")}>
            {trip.days.length > 0 && <div className="document-index-days" role="group" aria-label={translate(thai, "tripDocument", "tripDays")}>
              {trip.days.map((day, index) => (
                <a className="document-index-day" href={`#day-${day.id}`} key={day.id}>
                  <span>{dayLabel(index)}</span>
                  {trip.days.length > 1 && <time dateTime={day.date}>{indexDateFormat.format(new Date(`${day.date}T12:00:00Z`))}</time>}
                </a>
              ))}
            </div>}
            {(hasBookings || hasCosts) && <div className="document-index-sections" role="group" aria-label={translate(thai, "tripDocument", "tripDetails")}>
              {hasBookings && <a className="document-index-section" href="#document-bookings"><Ticket size={16} aria-hidden="true" />{bookingsLabel}</a>}
              {hasCosts && <a className="document-index-section" href="#document-costs"><Wallet size={16} aria-hidden="true" />{costsLabel}</a>}
            </div>}
          </nav>
        )}

        {trip.days.length === 0 && (
          <div className="document-empty">
            {!coverHref && <TravelIllustration variant="map" className="document-empty-art" />}
            <p>{translate(thai, "tripDocument", "noItineraryYet")}</p>
          </div>
        )}

        {trip.days.map((day, index) => {
          const entries = [
            ...day.items.map(item => ({ kind: "item" as const, item, position: item.position })),
            ...day.bookings.flatMap(ref => {
              const booking = bookingsById.get(ref.id);
              return booking ? [{ kind: "booking" as const, booking, position: ref.position }] : [];
            }),
          ].sort((a, b) => a.position - b.position);
          const travelers = trip.travelers.filter(row => day.travelerIds.includes(row.id)).map(row => row.name);

          return (
            <section className="document-day" key={day.id} id={`day-${day.id}`} aria-labelledby={`document-day-title-${day.id}`}>
              <header className="document-section-heading">
                <div className="document-section-title">
                  <h2 id={`document-day-title-${day.id}`}>{day.title || dayLabel(index)}</h2>
                  <time dateTime={day.date}>{date(day.date)}</time>
                </div>
                {day.route && <p>{day.route}</p>}
                {travelers.length > 0 && <p className="document-attendance"><UsersRound size={14} aria-hidden="true" /><span>{travelers.join(", ")}</span></p>}
              </header>

              {entries.length === 0 && <p className="document-empty">{translate(thai, "tripDocument", "noStopsPlannedForThisDay")}</p>}
              {entries.length > 0 && (
                <ol className="document-stops" role="list">
                  {entries.map(entry => {
                    if (entry.kind === "booking") {
                      const { booking } = entry;
                      const rentalPlaces = booking.kind === "RENTAL" ? rentalEndpoints(booking) : null;
                      const sameDay = booking.startDate === booking.endDate;
                      const place = rentalPlaces
                        ? (day.date === booking.startDate ? rentalPlaces.pickup.location : day.date === booking.endDate ? rentalPlaces.dropoff.location : null)
                        : booking.location || booking.vendor;
                      const timing = bookingTiming(booking, day.date, thai);
                      return (
                        <li className="document-stop" key={`booking-${booking.id}`}>
                          <div className={`document-time${timing.isClockTime ? "" : " document-time--booking-label"}`}>
                            {timing.label}
                          </div>
                          <div className="document-stop-content">
                            <h3>{booking.title}</h3>
                            {place && <p className="document-route">{place}</p>}
                            {rentalPlaces && sameDay && rentalPlaces.dropoff !== rentalPlaces.pickup && rentalPlaces.dropoff.location && (
                              <p className="document-route">{translate(thai, "tripDocument", "return")} · {rentalPlaces.dropoff.location}</p>
                            )}
                            <a className="inline-action-link document-action document-booking-link" href={`#booking-${booking.id}`}>
                              <span>{translate(thai, "tripDocument", "viewBooking")}</span>
                            </a>
                          </div>
                        </li>
                      );
                    }

                    const { item } = entry;
                    const imageHref = safeHref(item.imageUrl);
                    const route = [item.origin, item.destination].filter(Boolean).join(" → ");
                    const isDrive = item.category === "TRANSPORT" && item.transportMode === "CAR";
                    const directionsUrl = isDrive ? googleMapsDrivingDirectionsUrl(item.origin ?? "", item.destination ?? "") : null;
                    return (
                      <li className="document-stop" key={`item-${item.id}`}>
                        <div className="document-time">
                          {item.startTime ? <time dateTime={item.startTime}>{item.startTime}</time> : "—"}
                          {item.endTime && <span>– <time dateTime={item.endTime}>{item.endTime}</time>{item.endDayOffset > 0 && ` (+${item.endDayOffset})`}</span>}
                          {item.startTimeZone && <small>{item.startTimeZone.replaceAll("/", "/\u200b")}</small>}
                          {item.endTimeZone && item.endTimeZone !== item.startTimeZone && <small>{item.endTimeZone.replaceAll("/", "/\u200b")}</small>}
                        </div>
                        <div className="document-stop-content">
                          <h3>{item.title}</h3>
                          {route && <p className="document-route">{route}</p>}
                          {isDrive && (item.driveDurationMinutes !== null || item.driveDistanceKm !== null) && <p className="document-route document-drive-summary">
                            {item.driveDurationMinutes !== null && <span><Clock3 size={13} aria-hidden="true" />{formatDriveDuration(item.driveDurationMinutes, locale)}</span>}
                            {item.driveDistanceKm !== null && <span><Route size={13} aria-hidden="true" />{new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(item.driveDistanceKm)} km</span>}
                            {item.driveBufferMinutes !== null && item.driveBufferMinutes > 0 && <span>{translate(locale, "plannerClient", "extraTimeTotal", { duration: formatDriveDuration(item.driveBufferMinutes, locale) })}</span>}
                          </p>}
                          {directionsUrl && <a className="inline-action-link document-action" href={directionsUrl} target="_blank" rel="noopener noreferrer">
                            <CarFront size={14} aria-hidden="true" /><span>{translate(locale, "plannerClient", "openDrivingDirections")}</span><ExternalLink className="document-action-end" size={13} aria-hidden="true" />
                          </a>}
                          <MapAction location={item.location} url={item.googleMapsUrl} />
                          {item.notes && <p className="document-notes">{item.notes}</p>}
                          {imageHref && (
                            <figure className="document-photo-figure">
                              <a className="document-photo-link" href={imageHref} target="_blank" rel="noopener noreferrer" aria-label={translate(thai, "tripDocument", "openPhotoForItemtitle", { "itemTitle": item.title })}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img className="document-stop-photo" src={imageHref} alt="" loading="eager" />
                                <span className="document-photo-open-hint"><ExternalLink size={12} aria-hidden="true" />{translate(thai, "tripDocument", "openPhoto")}</span>
                              </a>
                            </figure>
                          )}
                          <Resources links={item.links} attachments={item.attachments} />
                          {trip.moneyEntries.filter(cost => cost.itemId === item.id).map(cost => (
                            <p key={cost.id} className="document-inline-cost">
                              <span>{cost.title}{cost.stage === "ESTIMATE" ? (translate(thai, "tripDocument", "estimate")) : ""}</span>
                              <strong>{money(cost.amount, cost.currency)}</strong>
                            </p>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          );
        })}

        {hasBookings && (
          <section className="document-appendix" id="document-bookings" aria-labelledby="document-bookings-title">
            <header className="document-section-heading"><h2 id="document-bookings-title">{bookingsLabel}</h2></header>
            {trip.bookings.map(booking => {
              const rentalPlaces = booking.kind === "RENTAL" ? rentalEndpoints(booking) : null;
              const times = [booking.startTime, booking.endTime].filter(Boolean).join(" – ");
              return (
                <section className="document-booking" key={booking.id} id={`booking-${booking.id}`}>
                  <div className="document-booking-heading">
                    <div>
                      <h3>{booking.title}</h3>
                      {booking.vendor && <p className="document-route">{booking.vendor}</p>}
                    </div>
                    <div className="document-booking-meta">
                      <span>{dateRange(booking.startDate, booking.endDate)}</span>
                      {times && <span>{times}</span>}
                    </div>
                  </div>
                  {rentalPlaces ? <>
                    <MapAction location={rentalPlaces.pickup.location} url={rentalPlaces.pickup.googleMapsUrl}
                      label={translate(thai, "tripDocument", "pickup")} />
                    <MapAction location={rentalPlaces.dropoff.location} url={rentalPlaces.dropoff.googleMapsUrl}
                      label={translate(thai, "tripDocument", "return")} />
                  </> : <MapAction location={booking.location} url={booking.googleMapsUrl} />}
                  {booking.rooms && booking.rooms.length > 0 && <div className="document-rooms">
                    <h4>{translate(locale, "tripDocument", "rooms")}</h4>
                    <ul role="list">{booking.rooms.map((room) => {
                      const guests = room.travelerIds.flatMap((id) => travelersById.get(id) ?? []);
                      return <li key={room.id}>
                        <strong>{room.title}</strong>
                        <span>{dateRange(room.startDate ?? booking.startDate, room.endDate ?? booking.endDate)}</span>
                        <span>{guests.join(", ") || translate(locale, "tripDocument", "noRoomGuests")}</span>
                      </li>;
                    })}</ul>
                  </div>}
                  {booking.notes && <p className="document-notes">{booking.notes}</p>}
                  <Resources links={booking.links} attachments={booking.attachments} />
                </section>
              );
            })}
          </section>
        )}

        {hasCosts && (
          <section className="document-appendix" id="document-costs" aria-labelledby="document-costs-title">
            <header className="document-section-heading"><h2 id="document-costs-title">{costsLabel}</h2></header>
            {trip.moneyEntries.map(cost => (
              <div key={cost.id} className="document-cost">
                <div>
                  <h3>{cost.title}</h3>
                  <small>{cost.stage === "ESTIMATE" ? (translate(thai, "tripDocument", "estimate_23522")) : (translate(thai, "tripDocument", "actual"))}{cost.scope === "REFERENCE" ? (translate(thai, "tripDocument", "referencePrice")) : ""}</small>
                  <Resources attachments={cost.attachments} />
                </div>
                <strong>{money(cost.amount, cost.currency)}</strong>
              </div>
            ))}
          </section>
        )}
      </article>
    </main>
  );
}
