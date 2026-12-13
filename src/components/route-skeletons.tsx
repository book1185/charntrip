import { Suspense } from "react";
import { translate } from "@/lib/messages";
import { Skeleton } from "@/components/ui/skeleton";
import { Brand, BrandLockup } from "@/components/brand";
import { getLocale, type Locale } from "@/lib/locale";

function HeaderSkeleton({ page }: { page: "home" | "auth" | "trip" }) {
  const workspace = page === "trip";
  return <header className={`loading-header loading-header--${page}`} aria-hidden="true">
    <div className={`loading-header-inner loading-header-inner--${page}`}>
      <BrandLockup />
      {workspace && <div className="loading-header-nav"><Skeleton /><Skeleton /></div>}
      <div className="loading-header-actions">
        {page === "home" && <><Skeleton className="loading-language" /><Skeleton className="loading-public-action" /></>}
        {page === "auth" && <Skeleton className="loading-language" />}
        {page === "trip" && <Skeleton className="loading-trip-switcher" />}
        {page === "trip" && <Skeleton className="loading-account" />}
      </div>
    </div>
  </header>;
}

function StatusText({ locale }: { locale: Locale }) {
  return <span className="sr-only" role="status" lang={locale}>{translate(locale, "routeSkeletons", "loading")}</span>;
}

async function LocalizedStatus() {
  return <StatusText locale={await getLocale()} />;
}

function LoadingStatus() {
  return <Suspense fallback={<StatusText locale="en" />}><LocalizedStatus /></Suspense>;
}

async function LocalizedTripStatus() {
  const locale = await getLocale();
  const message = translate(locale, "plannerClient", "switchingTrip");
  return <span className="sr-only" role="status" lang={locale}>{message}</span>;
}

function TripStatus() {
  return <Suspense fallback={<span className="sr-only" role="status">Switching trips…</span>}><LocalizedTripStatus /></Suspense>;
}

export function HomeSkeleton() {
  return <div className="home-page route-loading" aria-busy="true">
    <LoadingStatus />
    <HeaderSkeleton page="home" />
    <main className="loading-home">
      <div className="loading-home-copy"><Skeleton className="loading-title" /><Skeleton className="loading-paragraph" /><Skeleton className="loading-paragraph loading-paragraph-short" /><Skeleton className="loading-action" /></div>
      <div className="loading-home-art"><Skeleton className="loading-home-preview" /><Skeleton className="loading-home-route" /></div>
      <div className="loading-home-features">
        <Skeleton className="loading-home-features-title" />
        <div className="loading-home-feature-list">{[0, 1, 2, 3].map((item) => <div className="loading-home-feature" key={item}><Skeleton className="loading-home-feature-icon" /><Skeleton className="loading-home-feature-label" /></div>)}</div>
      </div>
    </main>
  </div>;
}

export function AuthSkeleton() {
  return <div className="auth-page route-loading" aria-busy="true">
    <LoadingStatus />
    <HeaderSkeleton page="auth" />
    <main className="loading-auth-layout">
      <div className="loading-auth-panel"><Skeleton className="loading-title loading-title-short" /><Skeleton className="loading-paragraph" /><Skeleton className="loading-action" /><Skeleton className="loading-auth-link" /></div>
      <div className="loading-auth-route-sample">
        <Skeleton className="loading-auth-sample-title" />
        <div className="loading-auth-planner">
          <div className="loading-auth-planner-header"><Skeleton className="loading-auth-planner-title" /><Skeleton className="loading-auth-planner-meta" /></div>
          <div className="loading-auth-planner-tabs">{[0, 1, 2, 3].map((tab) => <Skeleton className="loading-auth-planner-tab" key={tab} />)}</div>
          <Skeleton className="loading-auth-planner-day" />
          <div className="loading-auth-planner-timeline">
            <div className="loading-auth-planner-entry"><Skeleton className="loading-auth-planner-icon" /><Skeleton className="loading-auth-planner-time" /><Skeleton className="loading-auth-planner-stop" /><Skeleton className="loading-auth-planner-category" /></div>
            <Skeleton className="loading-auth-planner-split" />
            <div className="loading-auth-planner-rooms">
              <Skeleton className="loading-auth-planner-category" />
              {[0, 1, 2].map((room) => <Skeleton className="loading-auth-planner-room" key={room} />)}
            </div>
          </div>
        </div>
      </div>
      <div className="loading-auth-features">
        <Skeleton className="loading-home-features-title" />
        <div className="loading-home-feature-list">{[0, 1, 2, 3].map((item) => <div className="loading-home-feature" key={item}><Skeleton className="loading-home-feature-icon" /><Skeleton className="loading-home-feature-label" /></div>)}</div>
      </div>
      <div className="loading-auth-art"><Skeleton className="loading-auth-place" /></div>
    </main>
    <footer className="loading-auth-footer"><Skeleton className="loading-auth-note" /></footer>
  </div>;
}

export function TripLibrarySkeleton() {
  return <div className="route-loading" aria-busy="true">
    <LoadingStatus />
    <main className="trips-content trips-library">
      <div className="workspace-heading trip-library-heading loading-library-heading">
        <div className="trip-library-heading-copy"><Skeleton className="loading-title loading-title-short" /><Skeleton className="loading-library-summary" /></div>
        <div className="trip-library-actions loading-library-actions"><Skeleton /><Skeleton /></div>
      </div>
      <Skeleton className="loading-workspace-search" />
      <div className="loading-trip-list">
        <div className="loading-trip-row loading-trip-featured">
          <Skeleton className="loading-trip-cover" />
          <div className="loading-trip-copy"><Skeleton className="loading-trip-kicker" /><Skeleton className="loading-trip-title" /><Skeleton className="loading-trip-meta" /><Skeleton className="loading-trip-meta loading-trip-meta-short" /></div>
        </div>
        {[0, 1].map((row) => <div className="loading-trip-row" key={row}><Skeleton className="loading-trip-cover" /><div className="loading-trip-copy"><Skeleton className="loading-trip-title" /><Skeleton className="loading-trip-meta" /><Skeleton className="loading-trip-meta loading-trip-meta-short" /></div></div>)}
      </div>
    </main>
  </div>;
}

export function TripPlannerContentSkeleton() {
  return <main className="planner-main route-loading loading-planner-main" aria-busy="true">
    <TripStatus />
    <div className="planner-route-progress" aria-hidden="true" />
    <section className="loading-trip-hero" aria-hidden="true">
      <Skeleton className="loading-trip-photo" />
      <div className="loading-trip-heading">
        <Skeleton className="loading-title loading-title-short" />
        <Skeleton className="loading-trip-meta" />
        <div className="loading-hero-actions"><Skeleton /><Skeleton /><Skeleton /></div>
      </div>
      <Skeleton className="loading-trip-overview-toggle" />
    </section>
    <div className="loading-planner-tabs" aria-hidden="true">{[0, 1, 2, 3].map((tab) => <div className="loading-planner-tab" key={tab}><Skeleton className="loading-planner-tab-icon" /><Skeleton className="loading-planner-tab-label" /></div>)}</div>
    <section className="loading-planner-content" aria-hidden="true">
      <div className="loading-day-dashboard">
        <div className="loading-day-strip">
          <Skeleton className="loading-day-prev" /><Skeleton className="loading-day-current" /><Skeleton className="loading-day-next" />
          <Skeleton className="loading-day-other" /><Skeleton className="loading-day-add" />
        </div>
        <div className="loading-day-heading"><div><Skeleton className="loading-title loading-title-short" /><Skeleton className="loading-trip-meta" /></div><Skeleton className="loading-add-button" /></div>
      </div>
      {[0, 1, 2].map((row) => <div className="loading-stop-row" key={row}>
        <Skeleton className="loading-stop-time" />
        <Skeleton className="loading-stop-marker" />
        <Skeleton className="loading-stop-title" />
        <div className="loading-stop-details"><Skeleton className="loading-stop-category" /><Skeleton className="loading-stop-meta" /></div>
        <Skeleton className="loading-stop-actions" />
      </div>)}
    </section>
  </main>;
}

export function DocumentSkeleton({ shared = false }: { shared?: boolean }) {
  return <main className={`trip-document-page route-loading loading-document${shared ? " loading-document--shared" : ""}`} aria-busy="true">
    <LoadingStatus />
    <div className="document-toolbar">
      {shared ? <Brand label="Charntrip" /> : <div className="document-toolbar-heading"><Skeleton className="loading-doc-back" /><Skeleton className="loading-doc-title" /></div>}
      <div className="document-toolbar-actions"><Skeleton className="loading-doc-save" /><div className="document-toolbar-tools"><Skeleton className="loading-doc-options" /><Skeleton className="loading-doc-options" /></div></div>
    </div>
    <article className="trip-document">
      <header className="document-cover document-cover--photo">
        <div className="document-cover-copy">
          <Skeleton className="loading-doc-trip-title" />
          <div className="document-meta loading-doc-meta"><Skeleton /><Skeleton /><Skeleton /></div>
        </div>
        <Skeleton className="document-cover-photo" />
      </header>
      <div className="document-reading-layout" data-index>
        <nav className="document-index loading-doc-index" aria-hidden="true">
          <div className="document-index-days">{[0, 1, 2, 3].map(day => <Skeleton key={day} />)}</div>
          <div className="document-index-sections"><Skeleton className="loading-doc-index-bookings" /><Skeleton className="loading-doc-index-costs" /></div>
        </nav>
        <div className="document-reading-content">
          {[0, 1, 2].map(day => <section className="document-day" key={day}>
            <header className="document-section-heading">
              <div className="document-section-title"><Skeleton className="loading-day-title" /><Skeleton className="loading-doc-date" /></div>
            </header>
            <div className="document-stops">
              {[0, 1, 2].map(row => (
                <div className="document-stop" key={row}>
                  <Skeleton className="document-marker loading-doc-marker" />
                  <div className="document-stop-content">
                    <div className="document-entry-heading"><Skeleton className="loading-stop-title" /><Skeleton className="loading-doc-time" /></div>
                    <Skeleton className="loading-trip-meta" />
                    {row === 1 && <>
                      <div className="document-price-row loading-doc-price"><Skeleton /><Skeleton /></div>
                      <div className="document-gallery loading-doc-gallery" data-photo-count="3"><Skeleton /><Skeleton /><Skeleton /></div>
                    </>}
                  </div>
                </div>
              ))}
            </div>
          </section>)}
          <section className="document-appendix loading-doc-appendix">
            <header className="document-section-heading"><Skeleton className="loading-day-title" /></header>
            {[0, 1].map(booking => <div className="document-booking loading-doc-booking" key={booking}>
              <div className="document-booking-heading"><Skeleton className="document-marker loading-doc-marker" /><div><Skeleton className="loading-stop-title" /><Skeleton className="loading-trip-meta" /></div></div>
              <div className="document-booking-body">
                {[0, 1].map(room => (
                  <div className="document-price-row loading-doc-room" key={room}>
                    <div className="document-room-details"><Skeleton /><Skeleton /></div>
                    <Skeleton />
                  </div>
                ))}
                <div className="document-gallery loading-doc-gallery" data-photo-count="3"><Skeleton /><Skeleton /><Skeleton /></div>
              </div>
            </div>)}
          </section>
          <section className="document-appendix loading-doc-appendix">
            <header className="document-section-heading"><Skeleton className="loading-day-title" /></header>
            {[0, 1].map(cost => <div className="document-cost" key={cost}>
              <div className="document-price-row"><Skeleton className="loading-stop-title" /><div className="loading-doc-cost-amount"><Skeleton /><Skeleton /></div></div>
              <div className="document-gallery loading-doc-gallery" data-photo-count="2"><Skeleton /><Skeleton /></div>
            </div>)}
          </section>
        </div>
      </div>
    </article>
  </main>;
}

export function UsersSkeleton() {
  return <div className="route-loading" aria-busy="true">
    <LoadingStatus />
    <main className="system-content"><div className="loading-users-heading"><Skeleton className="loading-title loading-title-short" /><Skeleton className="loading-count" /></div><div className="loading-users-layout"><section className="loading-users-list">{[0, 1, 2, 3].map((row) => <div className="loading-user-row" key={row}><Skeleton className="loading-user-avatar" /><div className="loading-user-copy"><Skeleton className="loading-user-name" /><Skeleton className="loading-user-email" /></div><Skeleton className="loading-user-role" /></div>)}</section><aside className="loading-role-guide"><Skeleton className="loading-user-name" /><Skeleton className="loading-user-email" /><Skeleton className="loading-guide-row" /><Skeleton className="loading-guide-row" /><Skeleton className="loading-guide-row" /></aside></div></main>
  </div>;
}
