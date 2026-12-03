"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarDays, ChevronDown, ClipboardPaste, Copy, ExternalLink, FileUp, MapPin, MessageSquareText, Pencil, Trash2 } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { CurrencyPicker } from "@/components/currency-picker";
import { addCalendarDays, parseDateKey } from "@/lib/trip-dates";
import { applyTripJson } from "./actions";
import { aiCategories, aiPlanImport, buildAiPrompt, parseAiPlan, type AiPlan, type AiStop } from "./ai-plan";
import type { TripRecord } from "./types";

export function AiPlannerButton({ trip = null, locale, variant = "outline", className }: {
  trip?: TripRecord | null;
  locale: string;
  variant?: "outline" | "secondary";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant={variant} className={className} onClick={() => setOpen(true)}>
        <MessageSquareText aria-hidden="true" />{locale === "th" ? "วางแผนด้วย AI" : "Plan with AI"}
      </Button>
      {open && <AiPlanner trip={trip} locale={locale} onClose={() => setOpen(false)} />}
    </>
  );
}

export function AiPlanner({ trip, locale, onClose }: { trip: TripRecord | null; locale: string; onClose: () => void }) {
  const router = useRouter();
  const th = locale === "th";
  const t = (en: string, thai: string) => th ? thai : en;
  const [refine, setRefine] = useState(false);
  const [step, setStep] = useState(0);
  const [details, setDetails] = useState({ destination: trip?.location || "", start: trip?.days[0]?.date || "", end: trip?.days.at(-1)?.date || "", pace: "balanced", wishes: "", locale });
  const [includeStops, setIncludeStops] = useState(false);
  const [source, setSource] = useState("");
  const [plan, setPlan] = useState<AiPlan | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const [discard, setDiscard] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const options = useRef<HTMLDetailsElement>(null);
  const [repairText, setRepairText] = useState("");
  const promptPreview = useRef<HTMLDetailsElement>(null);
  const manualPrompt = useRef<HTMLTextAreaElement>(null);
  const responseField = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const prompt = buildAiPrompt(details, trip, includeStops, refine);
  const count = plan?.days.reduce((sum, day) => sum + day.stops.length, 0) ?? 0;
  function go(next: number) {
    if (step === 2 && plan && next !== 2) setSource(JSON.stringify(plan, null, 2));
    setStep(next);
    setError("");
    setStatus("");
    setRepairText("");
    requestAnimationFrame(() => heading.current?.focus());
  }
  function chooseStep(next: number) {
    if (pending || next === step) return;
    if (next === 2) {
      if (step === 1) review();
      else if (plan) go(2);
      return;
    }
    go(next);
  }
  async function copy(value: string, next?: number) {
    setRepairText("");
    try {
      await navigator.clipboard.writeText(value);
      if (next !== undefined) go(next);
      setStatus(t("Prompt copied. Paste it into your AI chat.", "คัดลอกคำสั่งแล้ว นำไปวางในแชต AI ได้เลย"));
    } catch {
      if (next !== undefined && promptPreview.current) {
        promptPreview.current.open = true;
        manualPrompt.current?.focus();
        manualPrompt.current?.select();
      } else {
        setRepairText(value);
      }
      setStatus(t("Automatic copy is unavailable. Copy the prompt manually.", "คัดลอกอัตโนมัติไม่ได้ กรุณาคัดลอกข้อความด้วยตัวเอง"));
    }
  }
  function preparePrompt() {
    if (!trip && !details.destination.trim() && !details.wishes.trim()) {
      setError(t("Tell us where you want to go or describe your trip.", "พิมพ์จุดหมายหรือเล่าทริปที่อยากไปสักนิด"));
      return;
    }
    const { start, end } = details;
    if ((start || end) && (!parseDateKey(start) || !parseDateKey(end) || end < start || end > addCalendarDays(start, 59))) {
      setError(t("Choose a valid date range of up to 60 days, or clear both dates.", "เลือกช่วงวันที่ไม่เกิน 60 วัน หรือล้างวันที่ทั้งสองช่อง"));
      if (options.current) options.current.open = true;
      return;
    }
    setError("");
    void copy(prompt, 1);
  }
  function replaceResponse(value: string) {
    setSource(value);
    setStatus("");
    setRepairText("");
    setPlan(null);
    setError("");
  }
  function review() {
    try { const parsed = parseAiPlan(source); aiPlanImport(parsed, trip, refine); setPlan(parsed); setEdit(null); go(2); }
    catch (e) { setError(e instanceof Error ? e.message : "Check the response and try again."); }
  }
  function updateStop(d: number, s: number, patch: Partial<AiStop>) {
    setPlan(current => current && ({ ...current, days: current.days.map((day, i) => i === d ? { ...day, stops: day.stops.map((stop, j) => j === s ? { ...stop, ...patch } : stop) } : day) })); setError("");
  }
  function move(d: number, s: number, offset: number) {
    setPlan(current => {
      if (!current) return current;
      const days = current.days.map((day, i) => {
        if (i !== d) return day;
        const stops = [...day.stops]; const [stop] = stops.splice(s, 1); stops.splice(s + offset, 0, stop); return { ...day, stops };
      }); return { ...current, days };
    }); setEdit(null);
  }
  async function save() {
    if (!plan || pending) return;
    try {
      const checked = parseAiPlan(JSON.stringify(plan));
      setPending(true); setError("");
      const result = await applyTripJson(trip?.id ?? null, aiPlanImport(checked, trip, refine));
      if (!result.ok) { setError(result.error || t("Could not save. Try again.", "บันทึกไม่ได้ ลองอีกครั้ง")); return; }
      onClose();
      if (!trip && result.tripId) router.push(`/trips/${result.tripId}`); else router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : t("Could not save. Check your trip before retrying.", "บันทึกไม่ได้ ตรวจสอบทริปก่อนลองอีกครั้ง")); }
    finally { setPending(false); }
  }
  const steps = [t("Prompt", "เตรียมคำสั่ง"), t("Reply", "วางคำตอบ"), t("Review", "ตรวจแผน")];
  const canRefine = trip?.days.some(day => day.items.length > 0);
  const suggestions = refine
    ? [t("Group nearby stops", "จัดจุดแวะใกล้กันไว้ด้วยกัน"), t("Make each day less busy", "จัดให้แต่ละวันเที่ยวสบายขึ้น")]
    : [t("Add travel time", "เผื่อเวลาเดินทาง"), t("Suggest local food", "แนะนำอาหารท้องถิ่น"), t("Keep it relaxed", "จัดแบบเที่ยวสบาย ๆ")];
  return <Dialog open onOpenChange={open => { if (!open && !pending) { if (source || plan || details.wishes.trim()) setDiscard(true); else onClose(); } }}>
    <AppDialog title={t("Plan with AI", "วางแผนด้วย AI")} icon={<MessageSquareText />} placement="editor" className="ai-plan-dialog" closeDisabled={pending}>
      <ol className="ai-plan-progress" aria-label={t("Planning steps", "ขั้นตอนวางแผน")}>
        {steps.map((label, i) => <li key={label} aria-current={step === i ? "step" : undefined}>
          <button type="button" disabled={pending || (i === 2 && step === 0 && !plan)} onClick={() => chooseStep(i)}>{label}</button>
        </li>)}
      </ol>
      <div className="app-dialog-body ai-plan-body" aria-busy={pending} inert={pending}>
        <h3 ref={heading} tabIndex={-1}>{[t("What should AI plan?", "อยากให้ AI ช่วยวางแผนอะไร?"), t("Bring back the reply", "นำคำตอบจาก AI มาวาง"), t("Review before saving", "ตรวจแผนก่อนบันทึก")][step]}</h3>
        {status && <p className="ai-plan-status" role="status">{status}</p>}
        {step === 0 && <div className="ai-plan-brief">
          {canRefine && <div className="app-field">
            <label htmlFor="ai-task">{t("What to do with this trip", "สิ่งที่อยากทำกับทริปนี้")}</label>
            <Select value={refine ? "refine" : "add"} onValueChange={v => { setRefine(v === "refine"); setPlan(null); setError(""); }}>
              <SelectTrigger id="ai-task"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="add">{t("Find new stops", "หาจุดแวะเพิ่ม")}</SelectItem><SelectItem value="refine">{t("Improve the current plan", "ปรับแผนเดิม")}</SelectItem></SelectContent>
            </Select>
          </div>}
          <label className="app-field">
            <span>{refine ? t("What would you change?", "อยากปรับตรงไหน?") : t("Describe your trip", "เล่าทริปที่อยากไป")}</span>
            <textarea rows={3} maxLength={5000} value={details.wishes} onChange={e => setDetails({ ...details, wishes: e.target.value })}
              placeholder={refine ? t("Start later each morning and group nearby stops.", "อยากเริ่มเที่ยวสายขึ้น และจัดจุดแวะใกล้กันไว้วันเดียวกัน") : t("Kyoto for 3 days, by train, with plenty of time for cafés.", "เกียวโต 3 วัน เน้นรถไฟ อยากแวะคาเฟ่และเที่ยวแบบไม่รีบ")} />
          </label>
          <div className="ai-plan-ideas" aria-label={t("Ideas to add", "ไอเดียที่เพิ่มได้")}>
            {suggestions.map(idea => <Button key={idea} variant="outline" disabled={details.wishes.split("\n").includes(idea)} onClick={() => setDetails(previous => ({ ...previous, wishes: [previous.wishes.trim(), idea].filter(Boolean).join("\n").slice(0, 5000) }))}>{idea}</Button>)}
          </div>
          <details ref={options} className="ai-plan-disclosure">
            <summary><ChevronDown className="ai-plan-chevron" size={16} />{t("Destination, dates and preferences", "จุดหมาย วันที่ และรายละเอียดเพิ่มเติม")}</summary>
            <div className="ai-plan-option-fields">
              <label className="app-field"><span>{t("Destination", "จุดหมาย")}</span><Input value={details.destination} maxLength={100} onChange={e => setDetails({ ...details, destination: e.target.value })} /></label>
              <div className="ai-plan-fields">
                <label className="app-field"><span>{t("Start date", "วันเริ่มต้น")}</span><Input type="date" value={details.start} onChange={e => setDetails({ ...details, start: e.target.value })} /></label>
                <label className="app-field"><span>{t("End date", "วันสิ้นสุด")}</span><Input type="date" value={details.end} min={details.start} onChange={e => setDetails({ ...details, end: e.target.value })} /></label>
              </div>
              <div className="app-field"><label htmlFor="ai-pace">{t("Travel pace", "จังหวะการเที่ยว")}</label><Select value={details.pace} onValueChange={pace => setDetails({ ...details, pace })}><SelectTrigger id="ai-pace"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="relaxed">{t("Relaxed", "เที่ยวสบาย ๆ")}</SelectItem><SelectItem value="balanced">{t("Balanced", "เที่ยวและพักพอดี ๆ")}</SelectItem><SelectItem value="packed">{t("Packed", "เที่ยวจัดเต็ม")}</SelectItem></SelectContent></Select></div>
              {trip && !refine && <label className="ai-plan-context"><Checkbox checked={includeStops} onCheckedChange={v => setIncludeStops(v === true)} /><span>{t("Include current stops to avoid repeats", "แนบจุดแวะเดิมเพื่อช่วยเลี่ยงสถานที่ซ้ำ")}</span></label>}
            </div>
          </details>
          <details ref={promptPreview} className="ai-plan-disclosure"><summary><ChevronDown className="ai-plan-chevron" size={16} />{t("View or copy the prompt manually", "ดูคำสั่งหรือคัดลอกเอง")}</summary><textarea ref={manualPrompt} aria-label={t("Prompt preview", "ตัวอย่างคำสั่ง")} value={prompt} readOnly rows={6} /></details>
          {refine && <p className="ai-plan-caption">{t("The prompt includes saved stops and notes. Check it before sharing.", "คำสั่งจะแนบจุดแวะและบันทึกเดิม ตรวจดูก่อนส่งให้ AI ได้")}</p>}
        </div>}
        {step === 1 && <div className="ai-plan-paste">
          <div className="ai-plan-handoff">
            <p>{t("Paste the prompt into ChatGPT or your preferred AI. Copy the final reply and bring it back here.", "วางคำสั่งใน ChatGPT หรือ AI ที่ใช้ แล้วคัดลอกคำตอบสุดท้ายกลับมาวางที่นี่")}</p>
            <Button asChild variant="outline"><a href="https://chatgpt.com/" target="_blank" rel="noreferrer">{t("Open ChatGPT", "เปิด ChatGPT")}<ExternalLink /></a></Button>
          </div>
          <label className="app-field">
            <span>{t("AI reply", "คำตอบจาก AI")}</span>
            <textarea ref={responseField} className="ai-plan-source" value={source} maxLength={450000} onChange={e => replaceResponse(e.target.value)}
              placeholder={t("Paste the full reply here", "วางคำตอบทั้งหมดที่นี่")} rows={6} spellCheck={false} autoCapitalize="off" />
          </label>
          <div className="ai-plan-handoff">
            <Button variant="outline" onClick={async () => {
              try {
                const value = await navigator.clipboard.readText();
                if (value.trim()) replaceResponse(value);
                else setStatus(t("Your clipboard is empty.", "ยังไม่มีข้อความที่คัดลอกไว้"));
              } catch {
                responseField.current?.focus();
                setStatus(t("Paste into the reply field using your keyboard.", "แตะช่องคำตอบค้างไว้แล้วเลือกวาง หรือวางจากแป้นพิมพ์"));
              }
            }}><ClipboardPaste />{t("Paste reply", "วางคำตอบ")}</Button>
            <Button variant="ghost" onClick={() => file.current?.click()}><FileUp />{t("Open file", "เปิดไฟล์")}</Button>
            <input ref={file} type="file" accept=".json,application/json,text/plain" hidden onChange={async e => {
              const input = e.currentTarget;
              const selected = input.files?.[0];
              input.value = "";
              if (!selected) return;
              if (selected.size > 450000) { setStatus(t("Choose a file under 450 KB.", "เลือกไฟล์ขนาดไม่เกิน 450 KB")); return; }
              try { replaceResponse(await selected.text()); }
              catch { setStatus(t("Could not open that file.", "เปิดไฟล์ไม่ได้")); }
            }} />
          </div>
          {error && <div role="alert" className="ai-plan-error">
            <p>{t("This reply could not be turned into an itinerary. Copy the fix request, send it to the same AI chat, then paste the new reply here.", "แปลงคำตอบนี้เป็นแผนเที่ยวไม่ได้ คัดลอกคำขอให้ AI แก้ ส่งในแชตเดิม แล้วนำคำตอบใหม่มาวางที่นี่")}</p>
            <Button variant="outline" onClick={() => copy(`Fix this itinerary response using the format below. Keep its content and dates. Validation issue: ${error}\n${prompt}\nResponse:\n${source}`)}><Copy />{t("Copy fix request", "คัดลอกคำขอให้ AI แก้")}</Button>
            {repairText && <textarea aria-label={t("Fix request", "คำขอให้ AI แก้")} value={repairText} readOnly rows={4} onFocus={e => e.currentTarget.select()} />}
          </div>}
        </div>}
        {step === 2 && plan && <div className="ai-plan-review">
          <div className="ai-plan-review-summary"><span><CalendarDays />{plan.days.length} {t("days", "วัน")}</span><span><MapPin />{count} {t("stops", "จุดแวะ")}</span></div>
          <p>{refine ? t("Saved stops marked Update will be edited. Omitted stops, bookings and costs stay in place. New stops are appended. Reordering applies to the included saved stops.", "รายการที่ระบุว่าปรับปรุงจะแก้ไขจุดแวะเดิม รายการที่ไม่ได้ส่งกลับมา การจอง และค่าใช้จ่ายยังอยู่ จุดแวะใหม่จะเพิ่มต่อท้าย") : trip ? t("These stops will be added after existing stops on each date. Your saved bookings and costs stay in place.", "จุดแวะใหม่จะเพิ่มต่อท้ายแผนเดิมของแต่ละวัน การจองและค่าใช้จ่ายที่บันทึกไว้ยังอยู่ครบ") : t("Create the trip, then drag stops, add photos and split costs in your timeline.", "สร้างทริปแล้วลากจัดลำดับจุดแวะ เพิ่มรูปภาพ และแบ่งค่าใช้จ่ายได้ในแผนเที่ยว")}</p>
          {!trip && <label className="app-field"><span>{t("Trip name", "ชื่อทริป")}</span><Input value={plan.title} maxLength={100} onChange={e => setPlan({ ...plan, title: e.target.value })} /></label>}
          <p className="ai-plan-caption">{t("AI suggestions need a quick check: opening hours, travel times and prices. Costs below are estimates for the whole group, saved as unpaid.", "ตรวจสอบเวลาเปิดปิด เวลาเดินทาง และราคาอีกครั้ง ค่าใช้จ่ายด้านล่างเป็นยอดประมาณการทั้งกลุ่ม และบันทึกเป็นยังไม่จ่าย")}</p>
          {plan.days.map((day, d) => <section className="ai-plan-day" key={d} aria-label={day.date}>
            <div className="ai-plan-day-heading"><div><time dateTime={day.date}>{parseDateKey(day.date) ? new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${day.date}T00:00:00Z`)) : t("Choose a date", "เลือกวันที่")}</time><h4>{day.title || t("Day plan", "แผนประจำวัน")}</h4></div><Button variant="ghost" size="icon" aria-label={t(`Remove ${day.date} from draft`, `นำวันที่ ${day.date} ออกจากร่าง`)} onClick={() => setPlan({ ...plan, days: plan.days.filter((_, i) => i !== d) })}><Trash2 /></Button></div>
            <details className="ai-plan-disclosure"><summary><Pencil size={16} />{t("Edit day", "แก้ไขวัน")}</summary><div className="ai-plan-fields"><label className="app-field"><span>{t("Date", "วันที่")}</span><Input type="date" value={day.date} onChange={e => setPlan({ ...plan, days: plan.days.map((v, i) => i === d ? { ...v, date: e.target.value } : v) })} /></label><label className="app-field"><span>{t("Day title", "ชื่อวัน")}</span><Input value={day.title} maxLength={100} onChange={e => setPlan({ ...plan, days: plan.days.map((v, i) => i === d ? { ...v, title: e.target.value } : v) })} /></label></div></details>
            {day.stops.map((stop, s) => { const key = `${d}-${s}`; const duplicate = !stop.existingStopId && trip?.days.find(existing => existing.date === day.date)?.items.some(item => item.title.trim().toLowerCase() === stop.title.trim().toLowerCase()); return <article className="ai-plan-stop" key={key}>
              <div className="ai-plan-stop-summary"><span className="ai-plan-time">{stop.startTime || "—"}{stop.endTime && `–${stop.endTime}`}</span><div><strong>{stop.title}</strong>{refine && <span className="ai-plan-estimate">{stop.existingStopId ? t("Update saved stop", "ปรับปรุงจุดแวะเดิม") : t("New stop", "จุดแวะใหม่")}</span>}{stop.existingStopId && <p>{t("Previously", "เดิม")}: {trip?.days.flatMap(d => d.items).find(i => i.id === stop.existingStopId)?.title} · {trip?.days.flatMap(d => d.items).find(i => i.id === stop.existingStopId)?.startTime || t("Any time", "ไม่ระบุเวลา")}</p>}{stop.location && <p>{stop.location}</p>}{stop.estimate && <span className="ai-plan-estimate">{stop.estimate} {stop.currency} {t("estimated", "โดยประมาณ")}</span>}{duplicate && <p className="ai-plan-warning">{t("A stop with this name already exists on this date.", "มีจุดแวะชื่อนี้ในวันนี้แล้ว")}</p>}</div><Button variant="ghost" size="icon" aria-expanded={edit === key} aria-label={t(`Edit ${stop.title}`, `แก้ไข ${stop.title}`)} onClick={() => setEdit(edit === key ? null : key)}><Pencil /></Button></div>
              {edit !== key && stop.notes && <p className="ai-plan-stop-notes">{stop.notes}</p>}
              {edit === key && <div className="ai-plan-stop-editor">
                <label className="app-field"><span>{t("Stop name", "ชื่อจุดแวะ")}</span><Input value={stop.title} maxLength={140} onChange={e => updateStop(d, s, { title: e.target.value })} /></label>
                <div className="app-field"><label id={`category-${key}`}>{t("Category", "หมวดหมู่")}</label><Select value={stop.category} onValueChange={category => updateStop(d, s, { category })}><SelectTrigger aria-labelledby={`category-${key}`}><SelectValue /></SelectTrigger><SelectContent>{aiCategories.map((category, i) => <SelectItem key={category} value={category}>{th ? ["สถานที่ท่องเที่ยว", "อาหาร", "เดินทาง", "กิจกรรม", "บันทึก", "อื่น ๆ"][i] : category.charAt(0) + category.slice(1).toLowerCase()}</SelectItem>)}</SelectContent></Select></div>
                <div className="ai-plan-fields">{(["startTime", "endTime"] as const).map((field, i) => <label key={field} className="app-field"><span>{i ? t("End time", "เวลาสิ้นสุด") : t("Start time", "เวลาเริ่ม")}</span><Input type="time" value={stop[field]} onChange={e => updateStop(d, s, { [field]: e.target.value })} /></label>)}</div>
                <label className="app-field"><span>{t("Location", "สถานที่")}</span><Input value={stop.location} maxLength={200} onChange={e => updateStop(d, s, { location: e.target.value })} /></label>
                <label className="app-field"><span>{t("Notes", "บันทึก")}</span><textarea value={stop.notes} maxLength={5000} rows={3} onChange={e => updateStop(d, s, { notes: e.target.value })} /></label>
                <label className="app-field"><span>{t("Google Maps link", "ลิงก์ Google Maps")}</span><Input type="url" value={stop.googleMapsUrl} onChange={e => updateStop(d, s, { googleMapsUrl: e.target.value })} /></label>
                <div className="ai-plan-fields"><label className="app-field"><span>{t("Group estimate", "ยอดประมาณการทั้งกลุ่ม")}</span><Input inputMode="decimal" placeholder={t("Optional", "ไม่บังคับ")} value={stop.estimate} onChange={e => updateStop(d, s, { estimate: e.target.value, currency: stop.currency || trip?.currency || "USD" })} /></label><div className="app-field"><label htmlFor={`currency-${key}`}>{t("Currency", "สกุลเงิน")}</label><CurrencyPicker id={`currency-${key}`} defaultValue={stop.currency || trip?.currency || "USD"} locale={locale} onChange={currency => updateStop(d, s, { currency })} /></div></div>
                <div className="ai-plan-stop-tools"><Button variant="outline" size="icon" disabled={!s} aria-label={t("Move up", "เลื่อนขึ้น")} onClick={() => move(d, s, -1)}><ArrowUp /></Button><Button variant="outline" size="icon" disabled={s === day.stops.length - 1} aria-label={t("Move down", "เลื่อนลง")} onClick={() => move(d, s, 1)}><ArrowDown /></Button><Button variant="ghost" onClick={() => { setPlan({ ...plan, days: plan.days.map((value, i) => i === d ? { ...value, stops: value.stops.filter((_, j) => j !== s) } : value) }); setEdit(null); }}><Trash2 />{t("Remove", "นำออก")}</Button><Button variant="outline" onClick={() => setEdit(null)}>{t("Done", "เสร็จ")}</Button></div>
              </div>}
            </article>; })}
          </section>)}
        </div>}
        {error && step !== 1 && <p className="ai-plan-error" role="alert">{error}</p>}
      </div>
      <div className="app-dialog-footer ai-plan-footer">
        {discard ? <>
          <span>{t("Discard this draft?", "ทิ้งร่างนี้หรือไม่?")}</span>
          <Button variant="outline" onClick={() => setDiscard(false)}>{t("Keep editing", "แก้ไขต่อ")}</Button>
          <Button variant="destructive" onClick={onClose}>{t("Discard", "ทิ้งร่าง")}</Button>
        </> : step === 0 ? <>
          <Button variant="ghost" onClick={() => go(1)}>{t("I have a reply", "มีคำตอบแล้ว")}</Button>
          <Button onClick={preparePrompt}><Copy />{t("Copy AI prompt", "คัดลอกคำสั่งให้ AI")}</Button>
        </> : <>
          <Button variant="ghost" disabled={pending} onClick={() => go(step - 1)}><ArrowLeft />{t("Back", "ย้อนกลับ")}</Button>
          <Button disabled={pending || (step === 1 && !source.trim()) || (step === 2 && !count)} onClick={() => step === 1 ? review() : void save()}>
            {pending ? t("Saving…", "กำลังบันทึก…") : step === 1 ? t("Review itinerary", "ตรวจแผนเที่ยว") : refine ? t("Apply changes", "บันทึกการปรับแผน") : trip ? t(`Add ${count} stops`, `เพิ่ม ${count} จุดแวะ`) : t("Create trip", "สร้างทริป")}
            {step === 1 && <ArrowRight />}
          </Button>
        </>}
      </div>
    </AppDialog>
  </Dialog>;
}
