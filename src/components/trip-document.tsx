import { CalendarDays, ExternalLink, MapPin, Paperclip, Route, Ticket, UsersRound } from "lucide-react";
import type { AttachmentRecord, LinkRecord, TripRecord } from "@/app/trips/[tripId]/types";
import { DocumentToolbar } from "@/components/trip-document-toolbar";
import { TravelIllustration } from "@/components/travel-illustration";
import { googleMapsSearchUrl } from "@/lib/google-maps";

function safeHref(value: string | null) {
  return value && /^(https?:\/\/|\/(?![\\/]))/.test(value) ? value : undefined;
}

function Resources({ links = [], attachments = [] }: { links?: LinkRecord[]; attachments?: AttachmentRecord[] }) {
  if (!links.length && !attachments.length) return null;

  return (
    <div className="document-resources">
      {links.map(link => (
        <a className="inline-action-link document-action" key={link.id} href={safeHref(link.url)} target="_blank" rel="noopener noreferrer">
          <span>{link.label}</span><ExternalLink className="document-action-end" size={13} aria-hidden="true" />
        </a>
      ))}
      {attachments.map(file => (
        <a className="inline-action-link document-action" key={file.fileName} href={safeHref(file.url)} target="_blank" rel="noopener noreferrer">
      <Paperclip size={14} aria-hidden="true" /><span>{file.name}</span>
        </a>
      ))}
    </div>
  );
}

function MapAction({ location, url }: { location: string | null; url: string | null }) {
  const href = safeHref(url) ?? (location ? googleMapsSearchUrl(location) : undefined);
  if (!href) return null;

  return (
    <a className="inline-action-link document-action document-map" href={href} target="_blank" rel="noopener noreferrer">
      <MapPin size={14} aria-hidden="true" /><span>{location || "Google Maps"}</span>
    </a>
  );
}

export function TripDocument({
  trip, locale, shared = false, expiresAt = null, privateAttachmentLinks = false,
}: {
  trip: TripRecord;
  locale: string;
  shared?: boolean;
  expiresAt?: string | null;
  privateAttachmentLinks?: boolean;
}) {
  const thai = locale === "th";
  const dateLocale = thai ? "th-TH" : "en-GB";
  const dateFormat = new Intl.DateTimeFormat(dateLocale, {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
  const indexDateFormat = new Intl.DateTimeFormat(dateLocale, { day: "numeric", month: "short", timeZone: "UTC" });
  const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const date = (value: string) => dateFormat.format(new Date(`${value}T12:00:00Z`));
  const dateRange = (start: string, end: string | null) => end && end !== start ? `${date(start)} – ${date(end)}` : date(start);
  const money = (amount: string, currency: string) => `${numberFormat.format(Number(amount))} ${currency}`;
  const dayLabel = (index: number) => thai ? `วันที่ ${index + 1}` : `Day ${index + 1}`;
  const bookingsLabel = thai ? "การจอง" : "Bookings";
  const costsLabel = thai ? "ค่าใช้จ่าย" : "Costs";
  const coverHref = safeHref(trip.coverImageUrl);
  const bookingsById = new Map(trip.bookings.map(booking => [booking.id, booking]));
  const hasBookings = trip.bookings.length > 0;
  const hasCosts = trip.moneyEntries.length > 0;
  const navigationItems = trip.days.length + Number(hasBookings) + Number(hasCosts);

  return (
    <main className="trip-document-page" lang={locale}>
      <DocumentToolbar tripId={trip.id} tripTitle={trip.title} shared={shared} thai={thai} expiresAt={expiresAt} hasDays={trip.days.length > 0} />
      {privateAttachmentLinks && <p className="document-private-note">{thai ? "ไฟล์แนบเปิดได้เฉพาะผู้ที่มีสิทธิ์เข้าถึงทริป" : "Attachments require access to the trip."}</p>}

      <article className="trip-document" aria-labelledby="document-title">
        <header className="document-cover">
          <h1 id="document-title">{trip.title}</h1>
          <div className="document-meta">
            {trip.location && <span><MapPin size={16} aria-hidden="true" />{trip.location}</span>}
            {trip.startsOn && <span><CalendarDays size={16} aria-hidden="true" />{dateRange(trip.startsOn, trip.endsOn)}</span>}
            {trip.days.length > 1 && <span><Route size={16} aria-hidden="true" />{trip.days.length} {thai ? "วัน" : "days"}</span>}
            {trip.travelers.length > 0 && <span><UsersRound size={16} aria-hidden="true" />{trip.travelers.length} {thai ? "คน" : trip.travelers.length === 1 ? "traveler" : "travelers"}</span>}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {coverHref && <img className="document-cover-photo" src={coverHref} alt="" />}
          <Resources attachments={trip.attachments} />
        </header>

        {navigationItems > 1 && (
          <nav className="document-index" data-wrap={navigationItems <= 6 || undefined} aria-label={thai ? "ไปยังส่วนต่าง ๆ ของทริป" : "Jump to a section"}>
            {trip.days.map((day, index) => (
              <a href={`#day-${day.id}`} key={day.id}>
                {dayLabel(index)}
                {trip.days.length > 1 && <time dateTime={day.date}>{indexDateFormat.format(new Date(`${day.date}T12:00:00Z`))}</time>}
              </a>
            ))}
            {hasBookings && <a href="#document-bookings">{bookingsLabel}</a>}
            {hasCosts && <a href="#document-costs">{costsLabel}</a>}
          </nav>
        )}

        {trip.days.length === 0 && (
          <div className="document-empty">
            {!coverHref && <TravelIllustration variant="map" className="document-empty-art" />}
            <p>{thai ? "ยังไม่มีแผนการเดินทาง" : "No itinerary yet."}</p>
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

              {entries.length === 0 && <p className="document-empty">{thai ? "ยังไม่มีจุดแวะวันนี้" : "No stops planned for this day."}</p>}
              {entries.length > 0 && (
                <ol className="document-stops" role="list">
                  {entries.map(entry => {
                    if (entry.kind === "booking") {
                      const { booking } = entry;
                      const place = booking.location || booking.vendor;
                      return (
                        <li className="document-stop" key={`booking-${booking.id}`}>
                          <div className="document-time">
                            {booking.startDate === day.date ? booking.startTime || bookingsLabel : thai ? "ต่อเนื่อง" : "Ongoing"}
                          </div>
                          <div className="document-stop-content">
                            <h3>{booking.title}</h3>
                            {place && <p className="document-route">{place}</p>}
                            <a className="inline-action-link document-action document-map" href={`#booking-${booking.id}`}>
                              <Ticket size={14} aria-hidden="true" /><span>{thai ? "ดูการจอง" : "Booking details"}</span>
                            </a>
                          </div>
                        </li>
                      );
                    }

                    const { item } = entry;
                    const imageHref = safeHref(item.imageUrl);
                    const route = [item.origin, item.destination].filter(Boolean).join(" → ");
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
                          <MapAction location={item.location} url={item.googleMapsUrl} />
                          {item.notes && <p className="document-notes">{item.notes}</p>}
                          {imageHref && (
                            <figure className="document-photo-figure">
                              <a className="document-photo-link" href={imageHref} target="_blank" rel="noopener noreferrer" aria-label={thai ? `เปิดรูปภาพของ ${item.title}` : `Open photo for ${item.title}`}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img className="document-stop-photo" src={imageHref} alt="" loading="eager" />
                                <span className="document-photo-open-hint"><ExternalLink size={12} aria-hidden="true" />{thai ? "เปิดรูป" : "Open photo"}</span>
                              </a>
                            </figure>
                          )}
                          <Resources links={item.links} attachments={item.attachments} />
                          {trip.moneyEntries.filter(cost => cost.itemId === item.id).map(cost => (
                            <p key={cost.id} className="document-inline-cost">
                              <span>{cost.title}{cost.stage === "ESTIMATE" ? (thai ? " (ประมาณ)" : " (estimate)") : ""}</span>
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
                  <MapAction location={booking.location} url={booking.googleMapsUrl} />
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
                  <small>{cost.stage === "ESTIMATE" ? (thai ? "ประมาณ" : "Estimate") : (thai ? "ยอดจริง" : "Actual")}{cost.scope === "REFERENCE" ? (thai ? " · ราคาอ้างอิง" : " · Reference price") : ""}</small>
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
