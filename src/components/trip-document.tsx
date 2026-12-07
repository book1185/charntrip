import { translate } from "@/lib/messages";
import { BedDouble, CalendarDays, CarFront, Clock3, ExternalLink, Image as ImageIcon, MapPin, Paperclip, Route, Ticket, UsersRound, Utensils, Wallet } from "lucide-react";
import type { AttachmentRecord, BookingRecord, LinkRecord, MoneyEntryRecord, TripRecord } from "@/app/trips/[tripId]/types";
import { DocumentToolbar } from "@/components/trip-document-toolbar";
import { TravelIllustration } from "@/components/travel-illustration";
import { rentalEndpoints } from "@/lib/rental-booking";
import { googleMapsSearchUrl } from "@/lib/google-maps";
import { formatDriveDuration, googleMapsDrivingDirectionsUrl } from "@/lib/drive-planning";
import { isPhotoResourceUrl, resourceDisplayLabel } from "@/lib/resource-urls";
import { TRIP_IMAGE_TYPES } from "@/lib/trip-file-types";
import { formatAmount, stayRoomCostTitle, toCents } from "@/app/trips/[tripId]/planner-money";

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

const categoryIcons = {
  ACTIVITY: Ticket, ATTRACTION: MapPin, FOOD: Utensils, TRANSPORT: Route,
  NOTE: CalendarDays, OTHER: MapPin, STAY: BedDouble, RENTAL: CarFront, PASS: Ticket,
};

function DocumentMarker({ category }: { category: string }) {
  const Icon = categoryIcons[category as keyof typeof categoryIcons] ?? Ticket;
  return <span className="document-marker" data-category={category} aria-hidden="true"><Icon size={16} /></span>;
}

function Resources({ links = [], attachments = [], imageUrl = null, photoLabel = "" }: {
  links?: LinkRecord[];
  attachments?: AttachmentRecord[];
  imageUrl?: string | null;
  photoLabel?: string;
}) {
  const resources = [
    { key: "primary-photo", url: imageUrl, label: photoLabel, photo: true, file: false, imageAttachment: false, format: null },
    ...links.map(link => ({
      key: `link-${link.id}`, url: link.url, label: resourceDisplayLabel(link.label, link.url),
      photo: isPhotoResourceUrl(link.label, link.url), file: false, imageAttachment: false, format: null,
    })),
    ...attachments.map(file => ({
      key: `file-${file.fileName}`, url: file.url, label: file.name,
      photo: false, file: true,
      imageAttachment: Object.hasOwn(TRIP_IMAGE_TYPES, file.contentType),
      format: TRIP_IMAGE_TYPES[file.contentType as keyof typeof TRIP_IMAGE_TYPES]?.toUpperCase()
        ?? file.fileName.split(".").at(-1)?.toUpperCase()
        ?? "FILE",
    })),
  ];
  const seenUrls = new Set<string>();
  const safeResources = resources.flatMap(resource => {
    const href = safeHref(resource.url);
    if (!href || seenUrls.has(href)) return [];
    seenUrls.add(href);
    return [{ ...resource, href }];
  });
  const photos = safeResources.filter(resource => resource.photo);
  const files = safeResources.filter(resource => !resource.photo);
  if (!safeResources.length) return null;

  return (
    <div className="document-resources">
      {photos.length > 0 && <div className="document-gallery" data-photo-count={photos.length}>
        {photos.map(({ key, href, label, file, format }) => (
          <a className="document-resource-photo" key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label || href}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="document-stop-photo" src={href} alt="" loading="lazy" />
            {file && <span className="document-photo-caption"><span>{label}</span><small>{format}</small></span>}
          </a>
        ))}
      </div>}
      {files.length > 0 && <div className="document-resource-links">
        {files.map(({ key, href, label, file, imageAttachment, format }) => (
          <a className="inline-action-link document-action" key={key} href={href} target="_blank" rel="noopener noreferrer">
            {file && (imageAttachment ? <ImageIcon size={14} aria-hidden="true" /> : <Paperclip size={14} aria-hidden="true" />)}
            <span>{label}</span>
            {file && <small className="document-file-format">{format}</small>}
            {!file && <ExternalLink className="document-action-end" size={13} aria-hidden="true" />}
          </a>
        ))}
      </div>}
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

function bookingRooms(booking: BookingRecord, costs: MoneyEntryRecord[]) {
  const rooms = booking.rooms ?? [];
  const linkedIds = new Set(rooms.map(room => room.costId));
  return rooms.map(room => {
    const title = stayRoomCostTitle(booking.title, room.title);
    const matches = costs.filter(cost => !linkedIds.has(cost.id) && cost.title === title);
    const uniqueTitle = rooms.every(other => other.id === room.id || stayRoomCostTitle(booking.title, other.title) !== title);
    // Older plans may have a room price whose only link is its generated title.
    const cost = room.costId
      ? costs.find(cost => cost.id === room.costId)
      : uniqueTitle && matches.length === 1 ? matches[0] : undefined;
    return { room, cost };
  });
}

function CostAmount({ cost, locale, showActual = false }: { cost: MoneyEntryRecord; locale: string; showActual?: boolean }) {
  const status = [
    cost.stage === "ESTIMATE" ? translate(locale, "tripDocument", "estimate_23522") : showActual ? translate(locale, "tripDocument", "actual") : null,
    cost.scope === "REFERENCE" ? translate(locale, "tripDocument", "referencePrice") : null,
  ].filter(Boolean).join(" · ");
  return (
    <div className="document-price">
      <strong>{formatAmount(toCents(cost.amount), locale)} {cost.currency}</strong>
      {cost.unitPrice && <small>{translate(locale, "tripDocument", "pricePerPerson", { amount: `${formatAmount(toCents(cost.unitPrice), locale)} ${cost.currency}` })}</small>}
      {status && <small>{status}</small>}
    </div>
  );
}

function CostRows({ costs, locale }: { costs: Array<{ cost: MoneyEntryRecord; label?: string }>; locale: string }) {
  if (!costs.length) return null;
  return (
    <ul className="document-prices" role="list">
      {costs.map(({ cost, label }) => (
        <li key={cost.id} className="document-price-row">
          <span>{label ?? cost.title}</span>
          <CostAmount cost={cost} locale={locale} />
        </li>
      ))}
    </ul>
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
  const dayLabel = (index: number) => translate(thai, "tripDocument", "dayIndex1", { "index1": index + 1 });
  const bookingsLabel = translate(thai, "tripDocument", "bookings");
  const costsLabel = translate(thai, "tripDocument", "costs");
  const coverHref = safeHref(trip.coverImageUrl);
  const travelersById = new Map(trip.travelers.map(({ id, name }) => [id, name]));
  const bookingsById = new Map(trip.bookings.map(booking => {
    const costs = trip.moneyEntries.filter(cost => cost.bookingId === booking.id);
    const rooms = bookingRooms(booking, costs);
    const days = trip.days.filter(day => day.bookings.some(ref => ref.id === booking.id));
    return [booking.id, { booking, costs, rooms, days }] as const;
  }));
  const hasBookings = trip.bookings.length > 0;
  const hasCosts = trip.moneyEntries.length > 0;
  const navigationItems = trip.days.length + Number(hasBookings) + Number(hasCosts);

  return (
    <main className="trip-document-page" lang={locale}>
      <DocumentToolbar tripId={trip.id} tripTitle={trip.title} shared={shared} thai={thai} expiresAt={expiresAt} hasDays={trip.days.length > 0} />

      <article className="trip-document" aria-labelledby="document-title">
        <header className={`document-cover${coverHref ? " document-cover--photo" : ""}`}>
          <div className="document-cover-copy">
            <h1 id="document-title">{trip.title}</h1>
            <div className="document-meta">
              {trip.location && <span><MapPin size={16} aria-hidden="true" />{trip.location}</span>}
              {trip.startsOn && <span><CalendarDays size={16} aria-hidden="true" />{dateRange(trip.startsOn, trip.endsOn)}</span>}
              {trip.days.length > 1 && <span><Route size={16} aria-hidden="true" />{trip.days.length} {translate(thai, "tripDocument", "days")}</span>}
              {trip.travelers.length > 0 && <span><UsersRound size={16} aria-hidden="true" />{translate(locale, "tripDocument", trip.travelers.length === 1 ? "travelerCountOne" : "travelerCountMany", { count: trip.travelers.length })}</span>}
            </div>
            <Resources attachments={trip.attachments} />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {coverHref && <img className="document-cover-photo" src={coverHref} alt="" />}
        </header>

        <div className="document-reading-layout" data-index={navigationItems > 1 || undefined}>
          {navigationItems > 1 && (
            <nav className="document-index" aria-label={translate(thai, "tripDocument", "jumpToASection")}>
              {trip.days.length > 0 && <div className="document-index-days" role="group" aria-label={translate(thai, "tripDocument", "tripDays")}>
                {trip.days.map((day, index) => (
                  <a className="document-index-day" href={`#day-${day.id}`} key={day.id}>
                    <span>{dayLabel(index)}</span>
                    <time dateTime={day.date}>{indexDateFormat.format(new Date(`${day.date}T12:00:00Z`))}</time>
                  </a>
                ))}
              </div>}
              {(hasBookings || hasCosts) && <div className="document-index-sections" role="group" aria-label={translate(thai, "tripDocument", "tripDetails")}>
                {hasBookings && <a className="document-index-section" href="#document-bookings"><Ticket size={16} aria-hidden="true" />{bookingsLabel}</a>}
                {hasCosts && <a className="document-index-section" href="#document-costs"><Wallet size={16} aria-hidden="true" />{costsLabel}</a>}
              </div>}
            </nav>
          )}

          <div className="document-reading-content">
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
                  const details = bookingsById.get(ref.id);
                  return details ? [{ kind: "booking" as const, details, position: ref.position }] : [];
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
                          const { booking, costs, rooms, days } = entry.details;
                          const rentalPlaces = booking.kind === "RENTAL" ? rentalEndpoints(booking) : null;
                          const sameDay = booking.startDate === booking.endDate;
                          const endpoint = day.date === booking.startDate ? rentalPlaces?.pickup : day.date === booking.endDate ? rentalPlaces?.dropoff : undefined;
                          const firstDay = days[0];
                          const showDetails = firstDay?.id === day.id;
                          const visibleCosts = costs.flatMap(cost => {
                            const room = rooms.find(row => row.cost?.id === cost.id)?.room;
                            const costDay = days.find(bookingDay => bookingDay.date === room?.startDate) ?? firstDay;
                            const label = room && cost.title === stayRoomCostTitle(booking.title, room.title) ? room.title : cost.title;
                            return costDay?.id === day.id ? [{ cost, label }] : [];
                          });
                          const timing = bookingTiming(booking, day.date, thai);
                          return (
                            <li className="document-stop" key={`booking-${booking.id}`}>
                              <DocumentMarker category={booking.kind} />
                              <div className="document-stop-content">
                                <div className="document-entry-heading">
                                  <h3>{booking.title}</h3>
                                  <div className={`document-time${timing.isClockTime ? "" : " document-time--booking-label"}`}>{timing.label}</div>
                                </div>
                                <CostRows costs={visibleCosts} locale={locale} />
                                {rentalPlaces ? (
                                  <div className="document-booking-maps">
                                    {endpoint && <MapAction location={endpoint.location} url={endpoint.googleMapsUrl} />}
                                    {sameDay && rentalPlaces.dropoff !== rentalPlaces.pickup && <MapAction location={rentalPlaces.dropoff.location}
                                      url={rentalPlaces.dropoff.googleMapsUrl} label={translate(locale, "tripDocument", "return")} />}
                                  </div>
                                ) : (
                                  <>
                                    {booking.vendor && booking.vendor !== booking.location && <p className="document-route">{booking.vendor}</p>}
                                    <MapAction location={booking.location} url={booking.googleMapsUrl} />
                                  </>
                                )}
                                {showDetails && <Resources imageUrl={booking.imageUrl} links={booking.links} attachments={booking.attachments}
                                  photoLabel={translate(thai, "tripDocument", "openPhotoForItemtitle", { itemTitle: booking.title })} />}
                                <a className="inline-action-link document-action document-booking-link" href={`#booking-${booking.id}`}>
                                  <span>{translate(thai, "tripDocument", "viewBooking")}</span>
                                </a>
                              </div>
                            </li>
                          );
                        }

                        const { item } = entry;
                        const route = [item.origin, item.destination].filter(Boolean).join(" → ");
                        const isDrive = item.category === "TRANSPORT" && item.transportMode === "CAR";
                        const directionsUrl = isDrive ? (safeHref(item.googleMapsUrl) ?? googleMapsDrivingDirectionsUrl(item.origin ?? "", item.destination ?? "")) : null;
                        return (
                          <li className="document-stop" key={`item-${item.id}`}>
                            <DocumentMarker category={item.category} />
                            <div className="document-stop-content">
                              <div className="document-entry-heading">
                                <h3>{item.title}</h3>
                                {(item.startTime || item.endTime) && <div className="document-time">
                                  {item.startTime && <time dateTime={item.startTime}>{item.startTime}</time>}
                                  {item.endTime && <span>{item.startTime && " – "}<time dateTime={item.endTime}>{item.endTime}</time>{item.endDayOffset > 0 && ` (+${item.endDayOffset})`}</span>}
                                  {item.startTimeZone && <small>{item.startTimeZone.replaceAll("/", "/\u200b")}</small>}
                                  {item.endTimeZone && item.endTimeZone !== item.startTimeZone && <small>{item.endTimeZone.replaceAll("/", "/\u200b")}</small>}
                                </div>}
                              </div>
                              {route && <p className="document-route">{route}</p>}
                              {isDrive && (item.driveDurationMinutes !== null || item.driveDistanceKm !== null) && <p className="document-route document-drive-summary">
                                {item.driveDurationMinutes !== null && <span><Clock3 size={13} aria-hidden="true" />{formatDriveDuration(item.driveDurationMinutes, locale)}</span>}
                                {item.driveDistanceKm !== null && <span><Route size={13} aria-hidden="true" />{new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(item.driveDistanceKm)} km</span>}
                                {item.driveBufferMinutes !== null && item.driveBufferMinutes > 0 && <span>{translate(locale, "plannerClient", "extraTimeTotal", { duration: formatDriveDuration(item.driveBufferMinutes, locale) })}</span>}
                              </p>}
                              {directionsUrl && <a className="inline-action-link document-action" href={directionsUrl} target="_blank" rel="noopener noreferrer">
                                <CarFront size={14} aria-hidden="true" /><span>{translate(locale, "plannerClient", "openDrivingDirections")}</span><ExternalLink className="document-action-end" size={13} aria-hidden="true" />
                              </a>}
                              {(!isDrive || !directionsUrl) && <MapAction location={item.location} url={item.googleMapsUrl} />}
                              <CostRows costs={trip.moneyEntries.filter(cost => cost.itemId === item.id).map(cost => ({ cost }))} locale={locale} />
                              {item.notes && <p className="document-notes">{item.notes}</p>}
                              <Resources imageUrl={item.imageUrl} links={item.links} attachments={item.attachments}
                                photoLabel={translate(thai, "tripDocument", "openPhotoForItemtitle", { itemTitle: item.title })} />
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
                        <DocumentMarker category={booking.kind} />
                        <div>
                          <h3>{booking.title}</h3>
                          <div className="document-booking-meta">
                            <span>{dateRange(booking.startDate, booking.endDate)}</span>
                            {times && <span>{times}</span>}
                          </div>
                          {booking.vendor && <p className="document-route">{booking.vendor}</p>}
                        </div>
                      </div>
                      {rentalPlaces ? <div className="document-booking-maps">
                        <MapAction location={rentalPlaces.pickup.location} url={rentalPlaces.pickup.googleMapsUrl}
                          label={translate(thai, "tripDocument", "pickup")} />
                        <MapAction location={rentalPlaces.dropoff.location} url={rentalPlaces.dropoff.googleMapsUrl}
                          label={translate(thai, "tripDocument", "return")} />
                      </div> : <MapAction location={booking.location} url={booking.googleMapsUrl} />}
                      {rentalPlaces && trip.moneyEntries.some(cost => cost.bookingId === booking.id) && <div className="document-rental-costs">
                        <h4>{translate(locale, "tripDocument", "rentalCosts")}</h4>
                        <ul role="list">{trip.moneyEntries.filter(cost => cost.bookingId === booking.id).map(cost => (
                          <li key={cost.id}>
                            <span>{cost.title}{cost.stage === "ESTIMATE" ? translate(thai, "tripDocument", "estimate") : ""}</span>
                            <strong>{money(cost.amount, cost.currency)}</strong>
                          </li>
                        ))}</ul>
                      </div>}
                      {booking.rooms && booking.rooms.length > 0 && <div className="document-rooms">
                        <h4>{translate(locale, "tripDocument", "rooms")}</h4>
                        <ul role="list">{booking.rooms.map((room) => {
                          const guests = room.travelerIds.flatMap((id) => travelersById.get(id) ?? []);
                          const linkedRoomCost = room.costId
                            ? trip.moneyEntries.find(cost => cost.id === room.costId)
                            : null;
                          // Older room-price entries may have the generated room title but no costId link.
                          // Recover only an unambiguous exact match; never guess between duplicate room names.
                          const matchingRoomCosts = trip.moneyEntries.filter(cost =>
                            cost.bookingId === booking.id && cost.title === stayRoomCostTitle(booking.title, room.title),
                          );
                          const roomCost = linkedRoomCost ?? (matchingRoomCosts.length === 1 ? matchingRoomCosts[0] : null);
                          return <li key={room.id}>
                            <strong>{room.title}</strong>
                            <span>{dateRange(room.startDate ?? booking.startDate, room.endDate ?? booking.endDate)}</span>
                            {guests.length > 0
                              ? <span>{guests.join(", ")}</span>
                              : !shared && <span>{translate(locale, "tripDocument", "noRoomGuests")}</span>}
                            {roomCost && <strong className="document-room-cost">{money(roomCost.amount, roomCost.currency)}</strong>}
                          </li>;
                        })}</ul>
                      </div>}
                      {booking.notes && <p className="document-notes">{booking.notes}</p>}
                      <Resources imageUrl={booking.imageUrl} links={booking.links} attachments={booking.attachments}
                        photoLabel={translate(thai, "tripDocument", "openPhotoForItemtitle", { itemTitle: booking.title })} />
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
                    </div>
                    <strong>{money(cost.amount, cost.currency)}</strong>
                    <Resources attachments={cost.attachments} />
                  </div>
                ))}
              </section>
            )}
          </div>
        </div>
      </article>
    </main>
  );
}
