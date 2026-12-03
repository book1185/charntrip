import { Skeleton } from "@/components/ui/skeleton";

function HeaderSkeleton({ page }: { page: "home" | "auth" | "workspace" | "trip" }) {
  const workspace = page === "workspace" || page === "trip";
  return <header className={`loading-header loading-header--${page}`} aria-hidden="true">
    <div className="loading-brand"><Skeleton className="loading-brand-mark" /><Skeleton className="loading-brand-name" /></div>
    {workspace && <div className="loading-header-nav"><Skeleton /><Skeleton /></div>}
    <div className="loading-header-actions">
      {page === "home" && <><Skeleton className="loading-language" /><Skeleton className="loading-public-action" /></>}
      {page === "auth" && <Skeleton className="loading-language" />}
      {page === "trip" && <Skeleton className="loading-trip-switcher" />}
      {(page === "workspace" || page === "trip") && <Skeleton className="loading-account" />}
    </div>
  </header>;
}

function LoadingStatus() {
  return <span className="sr-only" role="status">Loading</span>;
}

export function HomeSkeleton() {
  return <div className="home-page route-loading" aria-busy="true">
    <LoadingStatus />
    <HeaderSkeleton page="home" />
    <main className="loading-home">
      <div className="loading-home-copy"><Skeleton className="loading-title" /><Skeleton className="loading-paragraph" /><Skeleton className="loading-paragraph loading-paragraph-short" /><Skeleton className="loading-action" /></div>
      <div className="loading-home-art"><Skeleton className="loading-home-preview" /><Skeleton className="loading-home-route" /></div>
    </main>
  </div>;
}

export function AuthSkeleton() {
  return <div className="home-page route-loading" aria-busy="true">
    <LoadingStatus />
    <HeaderSkeleton page="auth" />
    <main className="loading-auth-layout">
      <Skeleton className="loading-auth-art" />
      <div className="loading-auth-panel"><Skeleton className="loading-auth-mark" /><Skeleton className="loading-title loading-title-short" /><Skeleton className="loading-paragraph" /><Skeleton className="loading-input" /><Skeleton className="loading-input" /><Skeleton className="loading-action" /><Skeleton className="loading-auth-link" /></div>
    </main>
  </div>;
}

export function TripLibrarySkeleton() {
  return <div className="trips-page route-loading" aria-busy="true">
    <LoadingStatus />
    <HeaderSkeleton page="workspace" />
    <main className="trips-content">
      <div className="loading-library-heading"><div><Skeleton className="loading-title loading-title-short" /><Skeleton className="loading-paragraph" /></div><div className="loading-library-actions"><Skeleton /><Skeleton /></div></div>
      <div className="loading-trip-list">
        {[0, 1, 2].map((row) => <div className="loading-trip-row" key={row}><Skeleton className="loading-trip-cover" /><div className="loading-trip-copy"><Skeleton className="loading-trip-title" /><Skeleton className="loading-trip-meta" /><Skeleton className="loading-trip-meta loading-trip-meta-short" /></div><Skeleton className="loading-trip-arrow" /></div>)}
      </div>
    </main>
  </div>;
}

export function PlannerSkeleton() {
  return <div className="planner-page route-loading" aria-busy="true">
    <LoadingStatus />
    <HeaderSkeleton page="trip" />
    <div className="planner-layout loading-planner-layout">
      <aside className="loading-planner-sidebar"><Skeleton className="loading-side-title" /><Skeleton className="loading-side-row" /><Skeleton className="loading-side-row" /><Skeleton className="loading-side-row" /></aside>
      <main className="loading-planner-main">
        <section className="loading-trip-hero"><Skeleton className="loading-trip-photo" /><div className="loading-trip-heading"><Skeleton className="loading-title loading-title-short" /><Skeleton className="loading-trip-meta" /><div className="loading-hero-actions"><Skeleton /><Skeleton /><Skeleton /></div></div></section>
        <div className="loading-planner-tabs">{[0, 1, 2, 3].map((tab) => <div className="loading-planner-tab" aria-hidden="true" key={tab}><Skeleton className="loading-planner-tab-icon" /><Skeleton className="loading-planner-tab-label" /></div>)}</div>
        <div className="loading-day-strip"><Skeleton /><Skeleton /><Skeleton /><Skeleton /></div>
        <section className="loading-planner-content"><div className="loading-day-heading"><div><Skeleton className="loading-title loading-title-short" /><Skeleton className="loading-trip-meta" /></div><Skeleton className="loading-add-button" /></div>
          {[0, 1, 2].map((row) => <div className="loading-stop-row" key={row}><Skeleton className="loading-stop-time" /><div className="loading-stop-copy"><Skeleton className="loading-stop-title" /><Skeleton className="loading-trip-meta" /></div></div>)}
        </section>
      </main>
    </div>
  </div>;
}

export function DocumentSkeleton() {
  return <main className="trip-document-page route-loading loading-document" aria-busy="true">
    <LoadingStatus />
    <div className="document-toolbar"><Skeleton className="loading-doc-brand" /><Skeleton className="loading-doc-title" /><Skeleton className="loading-doc-action" /></div>
    <article className="trip-document"><Skeleton className="loading-doc-cover" /><Skeleton className="loading-doc-trip-title" /><div className="loading-doc-meta"><Skeleton /><Skeleton /><Skeleton /></div><div className="loading-doc-index"><Skeleton /><Skeleton /><Skeleton /></div>
      {[0, 1, 2].map((day) => <section className="loading-doc-day" key={day}><Skeleton className="loading-day-title" /><div className="loading-doc-row"><Skeleton className="loading-doc-time" /><div><Skeleton className="loading-stop-title" /><Skeleton className="loading-trip-meta" /></div></div><div className="loading-doc-row"><Skeleton className="loading-doc-time" /><div><Skeleton className="loading-stop-title loading-stop-title-short" /><Skeleton className="loading-trip-meta" /></div></div></section>)}
    </article>
  </main>;
}

export function UsersSkeleton() {
  return <div className="trips-page system-page route-loading" aria-busy="true">
    <LoadingStatus />
    <HeaderSkeleton page="workspace" />
    <main className="system-content"><div className="loading-users-heading"><Skeleton className="loading-title loading-title-short" /><Skeleton className="loading-count" /></div><div className="loading-users-layout"><section className="loading-users-list">{[0, 1, 2, 3].map((row) => <div className="loading-user-row" key={row}><Skeleton className="loading-user-avatar" /><div className="loading-user-copy"><Skeleton className="loading-user-name" /><Skeleton className="loading-user-email" /></div><Skeleton className="loading-user-role" /></div>)}</section><aside className="loading-role-guide"><Skeleton className="loading-user-name" /><Skeleton className="loading-user-email" /><Skeleton className="loading-guide-row" /><Skeleton className="loading-guide-row" /><Skeleton className="loading-guide-row" /></aside></div></main>
  </div>;
}
