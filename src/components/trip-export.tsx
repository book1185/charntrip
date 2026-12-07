"use client";
import { translate } from "@/lib/messages";
import { useEffect, useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, FileDown, Link2, LoaderCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { Dialog } from "@/components/ui/dialog";
import { AppDialog } from "@/components/ui/app-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { TripSharingDialog, type TripShareMember } from "@/components/trip-sharing-dialog";

type PublicLink = { token: string; expiresAt: string | null; includeCosts: boolean; includeAttachments: boolean };

function TripShareSettingsSkeleton({ label }: { label: string }) {
  return <>
    <span className="sr-only" role="status">{label}</span>
    <div className="export-settings-skeleton" aria-busy="true">
      <Skeleton className="export-skeleton-copy" />
      <div className="export-skeleton-field"><Skeleton className="export-skeleton-label" /><Skeleton className="export-skeleton-control" /></div>
      <div className="export-skeleton-result">
        <Skeleton className="export-skeleton-label" />
        <div><Skeleton className="export-skeleton-url" /><Skeleton className="export-skeleton-action" /><Skeleton className="export-skeleton-action" /></div>
        <Skeleton className="export-skeleton-copy-short" />
      </div>
    </div>
  </>;
}

export function TripExport({ tripId, tripTitle, canShare, thai, sharing }: {
  tripId: string;
  tripTitle: string;
  canShare: boolean;
  thai: boolean;
  sharing: { ownerName: string; shares: TripShareMember[] } | null;
}) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<PublicLink | null>(null);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [now, setNow] = useState(0);
  const [pending, setPending] = useState(false);
  const [expiry, setExpiry] = useState("7");
  const [shareLocale, setShareLocale] = useState<"en" | "th">(thai ? "th" : "en");
  const [custom, setCustom] = useState("");
  const [pdfCosts, setPdfCosts] = useState(true);
  const [pdfAttachments, setPdfAttachments] = useState(true);
  const [costs, setCosts] = useState(false);
  const [attachments, setAttachments] = useState(true);
  const [copied, setCopied] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const toast = useToast();
  const endpoint = `/api/trips/${tripId}/public-link`;
  const dateLocale = thai ? "th-TH" : "en-GB";
  useEffect(() => {
    if (!open || !canShare) return;
    let active = true;
    fetch(endpoint, { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!active) return;
      setLoaded(true); setLink(data.link);
      if (data.link) {
        setCosts(data.link.includeCosts); setAttachments(data.link.includeAttachments);
        setExpiry(data.link.expiresAt ? "custom" : "never");
        if (data.link.expiresAt) {
          const date = new Date(data.link.expiresAt);
          setCustom(new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
        }
      }
    }).catch(() => {
      if (active) {
        setLoadFailed(true);
        toast({ kind: "error", message: translate(thai, "tripExport", "couldNotLoadSharingSettingsTryAgain") });
      }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, canShare, endpoint, thai, loadAttempt, toast]);
  async function save(remove = false) {
    setCopied(false);
    let expiresAt: string | null = null;
    if (!remove && expiry !== "never") {
      const date = expiry === "custom" ? new Date(custom) : new Date(Date.now() + Number(expiry) * 86400000);
      if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
        toast({ kind: "error", message: translate(thai, "tripExport", "chooseAnExpiryInTheFuture") });
        return;
      }
      expiresAt = date.toISOString();
    }
    setPending(true);
    try {
      const response = await fetch(endpoint, { method: remove ? "DELETE" : "POST", headers: { "Content-Type": "application/json" }, ...(!remove && { body: JSON.stringify({ expiresAt, includeCosts: costs, includeAttachments: attachments }) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setLink(remove ? null : data.link); setConfirmRevoke(false);
      toast({ kind: "success", message: remove ? translate(thai, "tripExport", "linkDisabled") : translate(thai, "tripExport", "linkSaved") });
    } catch { toast({ kind: "error", message: translate(thai, "tripExport", "couldNotSaveYourSettingsTryAgain") }); }
    finally { setPending(false); }
  }
  async function copyShareLink() {
    setCopied(false);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ kind: "success", message: translate(thai, "tripExport", "linkCopied") });
    } catch {
      toast({ kind: "error", message: translate(thai, "tripExport", "selectAndCopyTheLinkAbove") });
    }
  }
  const sharePath = link ? `/share/${link.token}?lang=${shareLocale}` : "";
  const shareUrl = link && typeof window !== "undefined" ? `${window.location.origin}${sharePath}` : "";
  const expired = link?.expiresAt && new Date(link.expiresAt).getTime() <= now;
  const exportUrl = `/trips/${tripId}/export?costs=${pdfCosts ? "1" : "0"}&attachments=${pdfAttachments ? "1" : "0"}`;
  const triggerLabel = canShare ? (translate(thai, "tripExport", "sharePdf")) : (translate(thai, "tripExport", "exportPdf"));
  const included = [
    thai ? "แผนเที่ยว" : "Itinerary",
    ...(costs ? [thai ? "ค่าใช้จ่าย" : "costs"] : []),
    ...(attachments ? [thai ? "ไฟล์แนบ" : "attachments"] : []),
  ].join(", ");
  return <>
    <Button
      type="button"
      variant="outline"
      aria-label={canShare ? (translate(thai, "tripExport", "shareAndExportPdf")) : triggerLabel}
      onClick={() => {
        setLoading(canShare);
        setLoaded(false);
        setLoadFailed(false);
        setCopied(false);
        setConfirmRevoke(false);
        setNow(Date.now());
        setOpen(true);
      }}
    >
      {canShare ? <Share2 aria-hidden="true" /> : <FileDown aria-hidden="true" />}
      {triggerLabel}
    </Button>
    <Dialog open={open} onOpenChange={value => { if (!pending) setOpen(value); }}>
      <AppDialog title={translate(thai, "tripExport", "shareExport")} icon={<Share2 />} closeLabel={translate(thai, "tripExport", "close")} closeDisabled={pending} className="trip-export-dialog">
        <div className="app-dialog-body export-dialog-body">
          <section className="export-pdf-section" aria-labelledby="export-pdf-heading">
            <div className="export-section-heading"><FileDown aria-hidden="true" /><h3 id="export-pdf-heading">{translate(thai, "tripExport", "pdfHeading")}</h3></div>
            <Button variant="outline" asChild><a href={exportUrl} target="_blank" rel="noopener noreferrer">{translate(thai, "tripExport", "previewSavePdf")}<ExternalLink size={14} aria-hidden="true" /></a></Button>
            <details className="task-options">
              <summary>{translate(thai, "tripExport", "pdfOptions")}<ChevronDown size={16} aria-hidden="true" /></summary>
              <div className="export-options">
                <label><Checkbox checked={pdfCosts} onCheckedChange={value => setPdfCosts(value === true)} />{translate(thai, "tripExport", "includeCosts")}</label>
                <label><Checkbox checked={pdfAttachments} onCheckedChange={value => setPdfAttachments(value === true)} />{translate(thai, "tripExport", "includeAttachments")}</label>
              </div>
            </details>
          </section>
          {canShare && <section className="export-link-section"><div className="export-section-heading"><Link2 /><div><h3>{translate(thai, "tripExport", "aLinkToYourItinerary")}</h3><p>{translate(thai, "tripExport", "anyoneWithTheLinkCanViewSavedChangesAppearAutomatically")}</p></div></div>
            {loading ? <TripShareSettingsSkeleton label={translate(thai, "tripExport", "loadingSettings")} /> : loadFailed ? <Button variant="outline" onClick={() => { setLoadFailed(false); setLoading(true); setLoadAttempt(current => current + 1); }}>{translate(thai, "tripExport", "retryLoadingSettings")}</Button> : <>
              {link && <div className="export-share-result"><div className="export-share-state">{expired ? (translate(thai, "tripExport", "linkExpired")) : (translate(thai, "tripExport", "linkIsAvailable"))}</div><div className="export-copy-row"><Input value={shareUrl} readOnly aria-label={translate(thai, "tripExport", "shareLink")} onFocus={event => event.currentTarget.select()} /><Button variant="outline" size="icon" disabled={Boolean(expired)} aria-label={translate(thai, "tripExport", "copyLink")} onClick={copyShareLink}>{copied ? <Check /> : <Copy />}</Button><Button variant="ghost" size="icon" asChild><a href={sharePath} target="_blank" rel="noopener noreferrer" aria-label={translate(thai, "tripExport", "openSharedItinerary")}><ExternalLink /></a></Button></div><p className="export-hint">{link.expiresAt ? `${translate(thai, "tripExport", "availableUntil")} ${new Date(link.expiresAt).toLocaleString(dateLocale)}` : (translate(thai, "tripExport", "noExpiry"))}</p></div>}
              <details className="task-options">
                <summary><span>{translate(thai, "tripExport", "linkContents")}<small className="task-options-caption">{included}</small></span><ChevronDown size={16} aria-hidden="true" /></summary>
                <div className="task-options-body">
                  <div className="export-options">
                    <label><Checkbox checked={costs} onCheckedChange={value => setCosts(value === true)} disabled={pending} />{translate(thai, "tripExport", "includeCosts")}</label>
                    <label><Checkbox checked={attachments} onCheckedChange={value => setAttachments(value === true)} disabled={pending} />{translate(thai, "tripExport", "includeAttachments")}</label>
                  </div>
                  <p className="export-hint">{translate(thai, "tripExport", "bookingPricesAlwaysShown")}</p>
                </div>
              </details>
              <details className="task-options">
                <summary><span>{translate(thai, "tripExport", "linkExpires")}{expiry === "7" && <small className="task-options-caption">{translate(thai, "tripExport", "in7Days")}</small>}</span><ChevronDown size={16} aria-hidden="true" /></summary>
                <div className="task-options-body">
                  <div className="export-expiry-field"><label htmlFor="share-expiry">{translate(thai, "tripExport", "linkExpires")}</label><Select value={expiry} onValueChange={setExpiry} disabled={pending}><SelectTrigger id="share-expiry"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="1">{translate(thai, "tripExport", "in24Hours")}</SelectItem><SelectItem value="7">{translate(thai, "tripExport", "in7Days")}</SelectItem><SelectItem value="30">{translate(thai, "tripExport", "in30Days")}</SelectItem><SelectItem value="custom">{translate(thai, "tripExport", "chooseDateTime")}</SelectItem><SelectItem value="never">{translate(thai, "tripExport", "never")}</SelectItem></SelectContent></Select></div>
                  {expiry === "custom" && <label className="export-custom-expiry">{translate(thai, "tripExport", "dateTimeOnYourDevice")}<Input type="datetime-local" value={custom} onChange={event => setCustom(event.target.value)} disabled={pending} /></label>}
                </div>
              </details>
              <div className="export-expiry-field"><label htmlFor="share-language">{translate(thai, "tripExport", "linkLanguage")}</label><Select value={shareLocale} onValueChange={(value) => setShareLocale(value as "en" | "th")} disabled={pending}><SelectTrigger id="share-language"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="en">{translate(thai, "tripExport", "english")}</SelectItem><SelectItem value="th">{translate(thai, "tripExport", "thai")}</SelectItem></SelectContent></Select></div>
              <div className="export-link-actions">
                <Button disabled={pending || !loaded} onClick={() => save()}>{pending ? <LoaderCircle className="animate-spin" /> : <Link2 aria-hidden="true" />}{translate(thai, "tripExport", link ? "saveLinkSettings" : "createShareLink")}</Button>
                {link && !confirmRevoke && <Button variant="ghost" className="text-destructive" disabled={pending} onClick={() => setConfirmRevoke(true)}>{translate(thai, "tripExport", "disableLink")}</Button>}
              </div>
              {confirmRevoke && <div className="export-revoke-confirm"><p>{translate(thai, "tripExport", "disableThisLinkRecipientsWillLoseAccessToTheItineraryAndItsAttachmentLinks")}</p><Button variant="outline" disabled={pending} onClick={() => setConfirmRevoke(false)}>{translate(thai, "tripExport", "cancel")}</Button><Button variant="destructive" disabled={pending} onClick={() => save(true)}>{translate(thai, "tripExport", "disableLink")}</Button></div>}
            </>}
          </section>}
          {canShare && sharing && <details className="task-options export-access-options">
            <summary>
              <span>{translate(thai, "workspaceTrips", "peopleWithAccess")}<small className="task-options-caption">{translate(thai, "workspaceTrips", "shareTripDescription")}</small></span>
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className="task-options-body">
              <TripSharingDialog inline tripId={tripId} tripTitle={tripTitle} ownerName={sharing.ownerName} shares={sharing.shares} locale={thai ? "th" : "en"} />
            </div>
          </details>}
        </div>
      </AppDialog>
    </Dialog>
  </>;
}
