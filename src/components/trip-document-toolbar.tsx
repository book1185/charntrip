"use client";
import { translate } from "@/lib/messages";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileDown, Link2, List, RefreshCw, SlidersHorizontal } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function DocumentToolbar({
  tripId, tripTitle, shared, thai, expiresAt, hasDays, sections, hasPhotos,
}: {
  tripId: string;
  tripTitle: string;
  shared: boolean;
  thai: boolean;
  expiresAt: string | null;
  hasDays: boolean;
  sections: { id: string; title: string; detail?: string }[];
  hasPhotos: boolean;
}) {
  const router = useRouter();
  const [newPage, setNewPage] = useState(false);
  const [includePhotos, setIncludePhotos] = useState(true);
  const jumpTarget = useRef<string | null>(null);
  const toast = useToast();
  const [printing, setPrinting] = useState(false);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!shared) return;
    const timer = window.setInterval(() => {
      if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) setExpired(true);
      else if (document.visibilityState === "visible") router.refresh();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [shared, expiresAt, router]);
  useEffect(() => {
    document.documentElement.classList.toggle("document-separate-days", hasDays && newPage);
    return () => document.documentElement.classList.remove("document-separate-days");
  }, [hasDays, newPage]);
  useEffect(() => {
    document.documentElement.classList.toggle("document-hide-photos", hasPhotos && !includePhotos);
    return () => document.documentElement.classList.remove("document-hide-photos");
  }, [hasPhotos, includePhotos]);

  async function print() {
    setPrinting(true);
    let timeout: number | undefined;
    try {
      const images = includePhotos ? Array.from(document.querySelectorAll<HTMLImageElement>(".trip-document img")) : [];
      const ready = Promise.all([document.fonts.ready, ...images.map(img => {
        img.loading = "eager";
        return img.decode().catch(() => undefined);
      })]);
      await Promise.race([ready, new Promise<void>(resolve => {
        timeout = window.setTimeout(resolve, 5000);
      })]);
      const previousTitle = document.title;
      document.title = `${tripTitle} — ${thai ? "กำหนดการ" : "itinerary"}`;
      try { window.print(); } finally { document.title = previousTitle; }
    } finally {
      window.clearTimeout(timeout);
      setPrinting(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({ kind: "success", message: translate(thai, "tripDocumentToolbar", "linkCopied") });
    } catch {
      toast({ kind: "error", message: translate(thai, "tripDocumentToolbar", "copyFromAddressBar") });
    }
  }

  const jumpLabel = translate(thai, "tripDocument", "jumpToASection");
  const optionsLabel = translate(thai, "tripDocumentToolbar", "itineraryOptions");
  return (
    <>
      <header className="document-toolbar">
        {shared ? (
          <Brand label={translate(thai, "tripDocumentToolbar", "home")} />
        ) : (
          <div className="document-toolbar-heading">
            <Button variant="ghost" size="icon" asChild>
              <Link href={`/trips/${tripId}`} aria-label={translate(thai, "tripDocumentToolbar", "backToTrip")}><ArrowLeft aria-hidden="true" /></Link>
            </Button>
            <span>{translate(thai, "tripDocumentToolbar", "pdfPreview")}</span>
          </div>
        )}
        <div className="document-toolbar-actions">
          <Button className="document-save-pdf" onClick={print} disabled={printing || expired}>
            <FileDown aria-hidden="true" />
            {printing ? (translate(thai, "tripDocumentToolbar", "preparing")) : (translate(thai, "tripDocumentToolbar", "savePdf"))}
          </Button>
          {(sections.length > 1 || shared || hasDays || hasPhotos) && (
            <div className="document-toolbar-tools">
              {sections.length > 1 && <Popover>
                <PopoverTrigger asChild>
                  <Button className="document-jump-trigger" variant="ghost" size="icon" aria-label={jumpLabel} title={jumpLabel}><List aria-hidden="true" /></Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="document-options document-jump-menu" aria-label={jumpLabel}
                  onCloseAutoFocus={event => {
                    const target = jumpTarget.current && document.getElementById(jumpTarget.current);
                    jumpTarget.current = null;
                    if (target) {
                      event.preventDefault();
                      target.focus({ preventScroll: true });
                    }
                  }}>
                  <nav aria-label={jumpLabel}>
                    <h2>{jumpLabel}</h2>
                    {sections.map(({ id, title, detail }) => <PopoverClose asChild key={id}>
                      <a href={`#${id}`} onClick={() => { jumpTarget.current = id; }}>
                        <span>{title}</span>
                        {detail && <small>{detail}</small>}
                      </a>
                    </PopoverClose>)}
                  </nav>
                </PopoverContent>
              </Popover>}
              {(shared || hasDays || hasPhotos) && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button className="document-settings-trigger" variant="ghost" size="icon" aria-label={optionsLabel} title={optionsLabel}><SlidersHorizontal aria-hidden="true" /></Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="document-options" aria-label={optionsLabel}>
                    {hasDays && (
                      <label className="document-page-toggle">
                        <Checkbox checked={newPage} onCheckedChange={value => setNewPage(value === true)} />
                        {translate(thai, "tripDocumentToolbar", "startEachDayOnANewPdfPage")}
                      </label>
                    )}
                    {hasPhotos && (
                      <label className="document-page-toggle">
                        <Checkbox checked={includePhotos} onCheckedChange={value => setIncludePhotos(value === true)} />
                        {translate(thai, "tripDocumentToolbar", "includePhotosInPdf")}
                      </label>
                    )}
                    {shared && !expired && <Button variant="ghost" onClick={copyLink}>
                      <Link2 aria-hidden="true" />{translate(thai, "tripDocumentToolbar", "copyLink")}
                    </Button>}
                    {shared && (
                      <Button variant="ghost" onClick={() => window.location.reload()}>
                        <RefreshCw aria-hidden="true" />{translate(thai, "tripDocumentToolbar", "refreshItinerary")}
                      </Button>
                    )}
                  </PopoverContent>
                </Popover>
              )}
            </div>
          )}
        </div>
      </header>
      {expired && <div className="document-expired" role="alert">{translate(thai, "tripDocumentToolbar", "thisLinkHasExpired")}</div>}
    </>
  );
}
