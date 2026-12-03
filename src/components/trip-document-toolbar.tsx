"use client";
import { translate } from "@/lib/messages";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileDown, RefreshCw, SlidersHorizontal } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function DocumentToolbar({
  tripId, tripTitle, shared, thai, expiresAt, hasDays,
}: {
  tripId: string;
  tripTitle: string;
  shared: boolean;
  thai: boolean;
  expiresAt: string | null;
  hasDays: boolean;
}) {
  const router = useRouter();
  const [newPage, setNewPage] = useState(false);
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
  async function print() {
    setPrinting(true);
    try {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).map(img => img.complete ? Promise.resolve() : new Promise(resolve => {
        img.addEventListener("load", resolve, { once: true }); img.addEventListener("error", resolve, { once: true }); setTimeout(resolve, 5000);
      })));
      const previousTitle = document.title;
      document.title = `${tripTitle} — itinerary`;
      try { window.print(); } finally { document.title = previousTitle; }
    } finally { setPrinting(false); }
  }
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
          {(shared || hasDays) && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={optionsLabel} title={optionsLabel}><SlidersHorizontal aria-hidden="true" /></Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="document-options" aria-label={optionsLabel}>
                {hasDays && (
                  <label className="document-page-toggle">
                    <Checkbox checked={newPage} onCheckedChange={value => setNewPage(value === true)} />
                    {translate(thai, "tripDocumentToolbar", "startEachDayOnANewPdfPage")}
                  </label>
                )}
                {shared && (
                  <Button variant="ghost" onClick={() => window.location.reload()}>
                    <RefreshCw aria-hidden="true" />{translate(thai, "tripDocumentToolbar", "refreshItinerary")}
                  </Button>
                )}
              </PopoverContent>
            </Popover>
          )}
        </div>
      </header>
      {expired && <div className="document-expired" role="alert">{translate(thai, "tripDocumentToolbar", "thisLinkHasExpired")}</div>}
    </>
  );
}
