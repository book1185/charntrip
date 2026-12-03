"use client";
import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, FileDown, Link2, LoaderCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { Dialog } from "@/components/ui/dialog";
import { AppDialog } from "@/components/ui/app-dialog";

type PublicLink = { token: string; expiresAt: string | null; includeCosts: boolean; includeAttachments: boolean };
export function TripExport({ tripId, canShare, thai }: { tripId: string; canShare: boolean; thai: boolean }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<PublicLink | null>(null);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [expiry, setExpiry] = useState("7");
  const [custom, setCustom] = useState("");
  const [costs, setCosts] = useState(false);
  const [attachments, setAttachments] = useState(true);
  const [copied, setCopied] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const endpoint = `/api/trips/${tripId}/public-link`;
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
    }).catch(() => { if (active) setError(thai ? "โหลดการตั้งค่าไม่ได้ ลองเปิดใหม่อีกครั้ง" : "Could not load sharing settings. Close and try again."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, canShare, endpoint, thai]);
  async function save(remove = false) {
    setError(""); setMessage(""); setCopied(false);
    let expiresAt: string | null = null;
    if (!remove && expiry !== "never") {
      const date = expiry === "custom" ? new Date(custom) : new Date(Date.now() + Number(expiry) * 86400000);
      if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) { setError(thai ? "เลือกวันหมดอายุในอนาคต" : "Choose an expiry in the future."); return; }
      expiresAt = date.toISOString();
    }
    setPending(true);
    try {
      const response = await fetch(endpoint, { method: remove ? "DELETE" : "POST", headers: { "Content-Type": "application/json" }, ...(!remove && { body: JSON.stringify({ expiresAt, includeCosts: costs, includeAttachments: attachments }) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setLink(remove ? null : data.link); setConfirmRevoke(false);
      setMessage(remove ? (thai ? "ปิดลิงก์แล้ว" : "Link disabled.") : (thai ? "บันทึกลิงก์แล้ว" : "Link saved."));
    } catch { setError(thai ? "บันทึกไม่ได้ โปรดลองอีกครั้ง" : "Could not save your settings. Try again."); }
    finally { setPending(false); }
  }
  const sharePath = link ? `/share/${link.token}` : "";
  const shareUrl = link && typeof window !== "undefined" ? `${window.location.origin}${sharePath}` : "";
  const expired = link?.expiresAt && new Date(link.expiresAt).getTime() <= now;
  const exportUrl = `/trips/${tripId}/export?costs=${costs ? "1" : "0"}&attachments=${attachments ? "1" : "0"}`;
  const triggerLabel = canShare ? (thai ? "แชร์ / PDF" : "Share / PDF") : (thai ? "ส่งออก PDF" : "Export PDF");
  return <>
    <Button
      type="button"
      variant={canShare ? "ghost" : "outline"}
      aria-label={canShare ? (thai ? "แชร์และส่งออก PDF" : "Share and export PDF") : triggerLabel}
      onClick={() => {
        setLoading(canShare);
        setLoaded(false);
        setError("");
        setMessage("");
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
      <AppDialog title={thai ? "แชร์และส่งออก" : "Share & export"} icon={<Share2 />} closeDisabled={pending} className="trip-export-dialog">
        <div className="app-dialog-body export-dialog-body">
          <section className="export-pdf-section"><div className="export-section-heading"><FileDown /><div><h3>{thai ? "แผนเที่ยวฉบับ PDF" : "A travel-ready PDF"}</h3><p>{thai ? "จัดหน้าอัตโนมัติ พร้อมลิงก์แผนที่และไฟล์แนบที่กดเปิดได้" : "Clean pages with clickable maps, web links and attachments."}</p></div></div>
            <div className="export-options"><label><Checkbox checked={costs} onCheckedChange={value => setCosts(value === true)} disabled={pending || loading} />{thai ? "แสดงค่าใช้จ่าย" : "Include costs"}</label><label><Checkbox checked={attachments} onCheckedChange={value => setAttachments(value === true)} disabled={pending || loading} />{thai ? "แสดงไฟล์แนบ" : "Include attachments"}</label></div>
            <Button variant="outline" asChild><a href={exportUrl} target="_blank" rel="noopener noreferrer"><FileDown />{thai ? "ดูตัวอย่างและบันทึก PDF" : "Preview & save PDF"}<ExternalLink size={14} /></a></Button>
            <p className="export-hint">{thai ? "เลือกขนาดกระดาษและจำนวนหน้าได้ในหน้าพิมพ์" : "Choose paper size and pages in the print dialog."}</p>
          </section>
          {canShare && <section className="export-link-section"><div className="export-section-heading"><Link2 /><div><h3>{thai ? "ลิงก์สำหรับดูแผนเที่ยว" : "A link to your itinerary"}</h3><p>{thai ? "ใครมีลิงก์ก็เปิดดูได้ ไม่ต้องเข้าสู่ระบบ แผนอัปเดตตามที่บันทึก" : "Anyone with the link can view. Saved changes appear automatically."}</p></div></div>
            {loading ? <p className="export-loading"><LoaderCircle className="animate-spin" size={16} />{thai ? "กำลังโหลด…" : "Loading settings…"}</p> : <>
              <p className="export-hint">{thai ? "ใช้ตัวเลือกค่าใช้จ่ายและไฟล์แนบด้านบน ไม่แชร์อีเมลหรือรายละเอียดการชำระเงิน" : "Uses the cost and attachment options above. Emails and payment details stay private."}</p>
              <div className="export-expiry-field"><label htmlFor="share-expiry">{thai ? "ลิงก์หมดอายุ" : "Link expires"}</label><Select value={expiry} onValueChange={setExpiry} disabled={pending}><SelectTrigger id="share-expiry"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="1">{thai ? "ใน 24 ชั่วโมง" : "In 24 hours"}</SelectItem><SelectItem value="7">{thai ? "ใน 7 วัน" : "In 7 days"}</SelectItem><SelectItem value="30">{thai ? "ใน 30 วัน" : "In 30 days"}</SelectItem><SelectItem value="custom">{thai ? "เลือกวันและเวลา" : "Choose date & time"}</SelectItem><SelectItem value="never">{thai ? "ไม่หมดอายุ" : "Never"}</SelectItem></SelectContent></Select></div>
              {expiry === "custom" && <label className="export-custom-expiry">{thai ? "วันและเวลาตามเครื่องของคุณ" : "Date & time on your device"}<Input type="datetime-local" value={custom} onChange={event => setCustom(event.target.value)} disabled={pending} /></label>}
              {link && <div className="export-share-result"><div className="export-share-state">{expired ? (thai ? "ลิงก์หมดอายุแล้ว" : "Link expired") : (thai ? "ลิงก์พร้อมใช้งาน" : "Link is available")}</div><div className="export-copy-row"><Input value={shareUrl} readOnly aria-label={thai ? "ลิงก์แชร์" : "Share link"} onFocus={event => event.currentTarget.select()} /><Button variant="outline" size="icon" disabled={Boolean(expired)} aria-label={thai ? "คัดลอกลิงก์" : "Copy link"} onClick={async () => { try { await navigator.clipboard.writeText(shareUrl); setCopied(true); } catch { setError(thai ? "คัดลอกลิงก์จากช่องด้านบน" : "Select and copy the link above."); } }}>{copied ? <Check /> : <Copy />}</Button><Button variant="ghost" size="icon" asChild><a href={sharePath} target="_blank" rel="noopener noreferrer" aria-label={thai ? "เปิดลิงก์แชร์" : "Open shared itinerary"}><ExternalLink /></a></Button></div><p className="export-hint" role="status">{copied ? (thai ? "คัดลอกแล้ว" : "Link copied.") : link.expiresAt ? `${thai ? "ใช้ได้ถึง" : "Available until"} ${new Date(link.expiresAt).toLocaleString(thai ? "th-TH" : "en-GB")}` : (thai ? "ไม่หมดอายุ" : "No expiry")}</p></div>}
            </>}
          </section>}
          {error && <p className="export-error" role="alert">{error}</p>}{message && <p className="export-message" role="status">{message}</p>}
          {confirmRevoke && <div className="export-revoke-confirm"><p>{thai ? "ปิดลิงก์นี้? ผู้รับจะเปิดแผนเที่ยวและไฟล์แนบผ่านลิงก์นี้ไม่ได้อีก" : "Disable this link? Recipients will lose access to the itinerary and its attachment links."}</p><Button variant="outline" disabled={pending} onClick={() => setConfirmRevoke(false)}>{thai ? "ยกเลิก" : "Cancel"}</Button><Button variant="destructive" disabled={pending} onClick={() => save(true)}>{thai ? "ปิดลิงก์" : "Disable link"}</Button></div>}
        </div>
        {canShare && <div className="app-dialog-footer export-dialog-footer">{link && !confirmRevoke && <Button variant="ghost" className="text-destructive" disabled={pending || loading} onClick={() => setConfirmRevoke(true)}>{thai ? "ปิดลิงก์" : "Disable link"}</Button>}<Button disabled={pending || loading || !loaded} onClick={() => save()}>{pending ? <LoaderCircle className="animate-spin" /> : <Link2 />}{link ? (thai ? "บันทึกการตั้งค่า" : "Save link settings") : (thai ? "สร้างลิงก์" : "Create share link")}</Button></div>}
      </AppDialog>
    </Dialog>
  </>;
}
