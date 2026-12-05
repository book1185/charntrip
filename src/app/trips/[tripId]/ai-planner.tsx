"use client";

import { getMessages, translate } from "@/lib/messages";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarDays, ChevronDown, ClipboardPaste, Copy, ExternalLink, FileUp, MapPin, MessageSquareText, Pencil, Trash2 } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ClearableDateTimeInput } from "@/components/clearable-date-time-input";
import { CurrencyPicker } from "@/components/currency-picker";
import { addCalendarDays, parseDateKey } from "@/lib/trip-dates";
import { localizeUserMessage } from "@/lib/localize-message";
import { applyTripJson } from "./actions";
import { aiCategories, aiPlanImport, buildAiPrompt, parseAiPlan, type AiPlan, type AiStop } from "./ai-plan";
import type { TripRecord } from "./types";
import { useToast } from "@/components/ui/toast";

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
        <MessageSquareText aria-hidden="true" />{translate(locale === "th", "aiPlanner", "planWithAi")}
      </Button>
      {open && <AiPlanner trip={trip} locale={locale} onClose={() => setOpen(false)} />}
    </>
  );
}

export function AiPlanner({ trip, locale, onClose }: { trip: TripRecord | null; locale: string; onClose: () => void }) {
  const router = useRouter();
  const [refine, setRefine] = useState(false);
  const [step, setStep] = useState(0);
  const [initialDetails] = useState(() => ({ destination: trip?.location || "", start: trip?.days[0]?.date || "", end: trip?.days.at(-1)?.date || "", pace: "balanced", wishes: "", locale }));
  const [details, setDetails] = useState(initialDetails);
  const [includeStops, setIncludeStops] = useState(false);
  const [source, setSource] = useState("");
  const [plan, setPlan] = useState<AiPlan | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [discard, setDiscard] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const dateStart = useRef<HTMLInputElement>(null);
  const [repairText, setRepairText] = useState("");
  const promptPreview = useRef<HTMLDetailsElement>(null);
  const manualPrompt = useRef<HTMLTextAreaElement>(null);
  const responseField = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const toast = useToast();
  const prompt = buildAiPrompt(details, trip, includeStops, refine);
  const dayCount = plan?.days.length ?? 0;
  const count = plan?.days.reduce((sum, day) => sum + day.stops.length, 0) ?? 0;
  const hasDraft = Boolean(source || plan || refine || includeStops ||
    Object.keys(initialDetails).some(key => details[key as keyof typeof details] !== initialDetails[key as keyof typeof details]));
  function go(next: number) {
    setStep(next);
    setError("");
    setRepairText("");
    requestAnimationFrame(() => heading.current?.focus());
  }
  async function copy(value: string, kind: "prompt" | "repair") {
    try {
      await navigator.clipboard.writeText(value);
      toast({ kind: "success", message: translate(locale, "aiPlanner", kind === "prompt" ? "promptCopiedPasteItIntoYourAiChat" : "fixRequestCopied") });
    } catch {
      if (kind === "prompt") {
        if (promptPreview.current) promptPreview.current.open = true;
        manualPrompt.current?.focus();
        manualPrompt.current?.select();
      } else {
        setRepairText(value);
      }
      toast({ kind: "error", message: translate(locale, "aiPlanner", kind === "prompt" ? "automaticCopyIsUnavailableCopyThePromptManually" : "copyFixRequestManually") });
    }
  }
  function preparePrompt() {
    if (!trip && !details.destination.trim() && !details.wishes.trim()) {
      setError(translate(locale, "aiPlanner", "tellUsWhereYouWantToGoOrDescribeYourTrip"));
      return;
    }
    const { start, end } = details;
    if ((start || end) && (!parseDateKey(start) || !parseDateKey(end) || end < start || end > addCalendarDays(start, 59))) {
      setError(translate(locale, "aiPlanner", "chooseAValidDateRangeOfUpTo60DaysOrClearBothDates"));
      dateStart.current?.focus();
      return;
    }
    go(1);
  }
  function replaceResponse(value: string) {
    setSource(value);
    setRepairText("");
    setPlan(null);
    setError("");
  }
  function review() {
    if (plan) { go(2); return; }
    try { const parsed = parseAiPlan(source); aiPlanImport(parsed, trip, refine); setPlan(parsed); setEdit(null); go(2); }
    catch (e) { setError(localizeUserMessage(e instanceof Error ? e.message : undefined, locale, translate(locale, "aiPlanner", "reviewResponseAgain")) ?? translate(locale, "aiPlanner", "reviewResponseAgain")); }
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
      if (!result.ok) { toast({ kind: "error", message: localizeUserMessage(result.error, locale, translate(locale, "aiPlanner", "saveFailedCheckTrip")) || translate(locale, "aiPlanner", "saveFailedCheckTrip") }); return; }
      toast({ kind: "success", message: translate(locale, "aiPlanner", "aiPlanSaved") });
      onClose();
      if (!trip && result.tripId) router.push(`/trips/${result.tripId}`); else router.refresh();
    } catch (e) { toast({ kind: "error", message: localizeUserMessage(e instanceof Error ? e.message : undefined, locale, translate(locale, "aiPlanner", "saveFailedCheckTrip")) ?? translate(locale, "aiPlanner", "saveFailedCheckTrip") }); }
    finally { setPending(false); }
  }
  const steps = [translate(locale, "aiPlanner", "tripDetails"), translate(locale, "aiPlanner", "aiReply"), translate(locale, "aiPlanner", "review")];
  const canRefine = trip?.days.some(day => day.items.length > 0);
  const suggestions = refine
    ? [translate(locale, "aiPlanner", "groupNearbyStops"), translate(locale, "aiPlanner", "makeEachDayLessBusy")]
    : [translate(locale, "aiPlanner", "addTravelTime"), translate(locale, "aiPlanner", "suggestLocalFood"), translate(locale, "aiPlanner", "keepItRelaxed")];
  return <Dialog open onOpenChange={open => { if (!open && !pending) { if (hasDraft) setDiscard(true); else onClose(); } }}>
    <AppDialog title={translate(locale, "aiPlanner", "planWithAi")} icon={<MessageSquareText />} placement="editor" className="ai-plan-dialog" closeLabel={translate(locale, "aiPlanner", "close")} closeDisabled={pending}>
      <ol className="ai-plan-progress" aria-label={translate(locale, "aiPlanner", "planningSteps")}>
        {steps.map((label, i) => <li key={label} aria-current={step === i ? "step" : undefined}>
          <span>{label}</span>
        </li>)}
      </ol>
      <div className="app-dialog-body ai-plan-body" aria-busy={pending} inert={pending}>
        <h3 ref={heading} tabIndex={-1}>{[translate(locale, "aiPlanner", "whatShouldAiPlan"), translate(locale, "aiPlanner", "useYourAi"), translate(locale, "aiPlanner", "reviewBeforeSaving")][step]}</h3>
        {error && step === 0 && <p className="ai-plan-error" role="alert">{error}</p>}
        {step === 0 && <div className="ai-plan-brief">
          {canRefine && <div className="app-field">
            <label htmlFor="ai-task">{translate(locale, "aiPlanner", "whatToDoWithThisTrip")}</label>
            <Select value={refine ? "refine" : "add"} onValueChange={v => { setRefine(v === "refine"); setPlan(null); setError(""); }}>
              <SelectTrigger id="ai-task"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="add">{translate(locale, "aiPlanner", "findNewStops")}</SelectItem><SelectItem value="refine">{translate(locale, "aiPlanner", "improveTheCurrentPlan")}</SelectItem></SelectContent>
            </Select>
          </div>}
          <div className="ai-plan-option-fields">
            <label className="app-field"><span>{translate(locale, "aiPlanner", "destination")}</span><Input value={details.destination} maxLength={100} onChange={e => setDetails({ ...details, destination: e.target.value })} /></label>
            <div className="ai-plan-fields ai-plan-dates">
              <label className="app-field"><span>{translate(locale, "aiPlanner", "startDate")}</span><Input ref={dateStart} type="date" value={details.start} onChange={e => setDetails({ ...details, start: e.target.value })} /></label>
              <label className="app-field"><span>{translate(locale, "aiPlanner", "endDate")}</span><Input type="date" value={details.end} min={details.start} onChange={e => setDetails({ ...details, end: e.target.value })} /></label>
            </div>
          </div>
          <label className="app-field">
            <span>{refine ? translate(locale, "aiPlanner", "whatWouldYouChange") : translate(locale, "aiPlanner", "describeYourTrip")}</span>
            <textarea rows={3} maxLength={5000} value={details.wishes} onChange={e => setDetails({ ...details, wishes: e.target.value })}
              placeholder={refine ? translate(locale, "aiPlanner", "startLaterEachMorningAndGroupNearbyStops") : translate(locale, "aiPlanner", "kyotoFor3DaysByTrainWithPlentyOfTimeForCafS")} />
          </label>
          <details className="ai-plan-disclosure">
            <summary><ChevronDown className="ai-plan-chevron" size={16} aria-hidden="true" />{translate(locale, "aiPlanner", "planningPreferences")}</summary>
            <div className="ai-plan-ideas" aria-label={translate(locale, "aiPlanner", "ideasToAdd")}>
              {suggestions.map(idea => <Button key={idea} variant="outline" disabled={details.wishes.split("\n").includes(idea)} onClick={() => setDetails(previous => ({ ...previous, wishes: [previous.wishes.trim(), idea].filter(Boolean).join("\n").slice(0, 5000) }))}>{idea}</Button>)}
            </div>
            <div className="ai-plan-option-fields">
              <div className="app-field"><label htmlFor="ai-pace">{translate(locale, "aiPlanner", "travelPace")}</label><Select value={details.pace} onValueChange={pace => setDetails({ ...details, pace })}><SelectTrigger id="ai-pace"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="relaxed">{translate(locale, "aiPlanner", "relaxed")}</SelectItem><SelectItem value="balanced">{translate(locale, "aiPlanner", "balanced")}</SelectItem><SelectItem value="packed">{translate(locale, "aiPlanner", "packed")}</SelectItem></SelectContent></Select></div>
              {trip && !refine && <label className="ai-plan-context"><Checkbox checked={includeStops} onCheckedChange={v => setIncludeStops(v === true)} /><span>{translate(locale, "aiPlanner", "includeCurrentStopsToAvoidRepeats")}</span></label>}
            </div>
          </details>
        </div>}
        {step === 1 && <div className="ai-plan-paste">
          <section className="ai-plan-prompt-panel" aria-label={translate(locale, "aiPlanner", "prompt")}>
            <p>{translate(locale, "aiPlanner", "pasteThePromptIntoChatgptOrYourPreferredAiCopyTheFinalReplyAndBringItBackHere")}</p>
            <div className="ai-plan-handoff">
              <Button type="button" onClick={() => void copy(prompt, "prompt")}><Copy aria-hidden="true" />{translate(locale, "aiPlanner", "copyAiPrompt")}</Button>
              <Button asChild variant="outline"><a href="https://chatgpt.com/" target="_blank" rel="noreferrer">{translate(locale, "aiPlanner", "openChatgpt")}<ExternalLink aria-hidden="true" /></a></Button>
            </div>
            <details ref={promptPreview} className="ai-plan-disclosure">
              <summary><ChevronDown className="ai-plan-chevron" size={16} aria-hidden="true" />{translate(locale, "aiPlanner", "promptPreview")}</summary>
              <textarea ref={manualPrompt} aria-label={translate(locale, "aiPlanner", "promptPreview")} value={prompt} readOnly rows={6} />
            </details>
            {refine && <p className="ai-plan-caption">{translate(locale, "aiPlanner", "thePromptIncludesSavedStopsAndNotesCheckItBeforeSharing")}</p>}
          </section>
          <label className="app-field">
            <span>{translate(locale, "aiPlanner", "aiReply")}</span>
            <textarea ref={responseField} className="ai-plan-source" value={source} maxLength={450000} onChange={e => replaceResponse(e.target.value)}
              placeholder={translate(locale, "aiPlanner", "pasteTheFullReplyHere")} rows={6} spellCheck={false} autoCapitalize="off" />
          </label>
          <div className="ai-plan-handoff ai-plan-reply-tools">
            <Button variant="outline" onClick={async () => {
              try {
                const value = await navigator.clipboard.readText();
                if (value.trim()) replaceResponse(value);
                else toast({ kind: "info", message: translate(locale, "aiPlanner", "yourClipboardIsEmpty") });
              } catch {
                responseField.current?.focus();
                toast({ kind: "info", message: translate(locale, "aiPlanner", "pasteIntoTheReplyFieldUsingYourKeyboard") });
              }
            }}><ClipboardPaste />{translate(locale, "aiPlanner", "pasteReply")}</Button>
            <Button variant="ghost" onClick={() => file.current?.click()}><FileUp />{translate(locale, "aiPlanner", "openFile")}</Button>
            <input ref={file} type="file" accept=".json,application/json,text/plain" hidden onChange={async e => {
              const input = e.currentTarget;
              const selected = input.files?.[0];
              input.value = "";
              if (!selected) return;
              if (selected.size > 450000) { toast({ kind: "error", message: translate(locale, "aiPlanner", "chooseAFileUnder450Kb") }); return; }
              try { replaceResponse(await selected.text()); }
              catch { toast({ kind: "error", message: translate(locale, "aiPlanner", "couldNotOpenThatFile") }); }
            }} />
          </div>
          {error && <div role="alert" className="ai-plan-error">
            <p>{error}</p>
            <Button variant="outline" onClick={() => copy(`Fix this itinerary response using the format below. Keep its content and dates. Validation issue: ${error}\n${prompt}\nResponse:\n${source}`, "repair")}><Copy />{translate(locale, "aiPlanner", "copyFixRequest")}</Button>
            {repairText && <textarea aria-label={translate(locale, "aiPlanner", "fixRequest")} value={repairText} readOnly rows={4} onFocus={e => e.currentTarget.select()} />}
          </div>}
        </div>}
        {step === 2 && plan && <div className="ai-plan-review">
          <div className="ai-plan-review-summary"><span><CalendarDays />{translate(locale, "plannerClient", dayCount === 1 ? "dayCountOne" : "dayCountMany", { count: dayCount })}</span><span><MapPin />{translate(locale, "aiPlanner", count === 1 ? "stopCountOne" : "stopCountMany", { count })}</span></div>
          {trip && <p>{translate(locale, "aiPlanner", refine ? "reviewUpdates" : "reviewNewStops")}</p>}
          {!trip && <label className="app-field"><span>{translate(locale, "aiPlanner", "tripName")}</span><Input value={plan.title} maxLength={100} onChange={e => setPlan({ ...plan, title: e.target.value })} /></label>}
          {plan.days.some(day => day.stops.some(stop => stop.estimate)) && <p className="ai-plan-caption">{translate(locale, "aiPlanner", "reviewEstimates")}</p>}
          {plan.days.map((day, d) => <section className="ai-plan-day" key={d} aria-label={day.date}>
            <div className="ai-plan-day-heading"><div><time dateTime={day.date}>{parseDateKey(day.date) ? new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${day.date}T00:00:00Z`)) : translate(locale, "aiPlanner", "chooseADate")}</time><h4>{day.title || translate(locale, "aiPlanner", "dayPlan")}</h4></div><Button variant="ghost" size="icon" aria-label={translate(locale, "aiPlanner", "removeDayFromDraft", { date: day.date })} onClick={() => { setPlan({ ...plan, days: plan.days.filter((_, i) => i !== d) }); setEdit(null); }}><Trash2 /></Button></div>
            <details className="ai-plan-disclosure"><summary><Pencil size={16} />{translate(locale, "aiPlanner", "editDay")}</summary><div className="ai-plan-fields"><label className="app-field"><span>{translate(locale, "aiPlanner", "date")}</span><Input type="date" value={day.date} onChange={e => setPlan({ ...plan, days: plan.days.map((v, i) => i === d ? { ...v, date: e.target.value } : v) })} /></label><label className="app-field"><span>{translate(locale, "aiPlanner", "dayTitle")}</span><Input value={day.title} maxLength={100} onChange={e => setPlan({ ...plan, days: plan.days.map((v, i) => i === d ? { ...v, title: e.target.value } : v) })} /></label></div></details>
            {day.stops.map((stop, s) => { const key = `${d}-${s}`; const duplicate = !stop.existingStopId && trip?.days.find(existing => existing.date === day.date)?.items.some(item => item.title.trim().toLowerCase() === stop.title.trim().toLowerCase()); return <article className="ai-plan-stop" key={key}>
              <div className="ai-plan-stop-summary"><span className="ai-plan-time">{stop.startTime || translate(locale, "aiPlanner", "anyTime")}{stop.endTime && `–${stop.endTime}`}</span><div><strong>{stop.title}</strong>{refine && <span className="ai-plan-estimate">{stop.existingStopId ? translate(locale, "aiPlanner", "updateSavedStop") : translate(locale, "aiPlanner", "newStop")}</span>}{stop.existingStopId && <p>{translate(locale, "aiPlanner", "previously")}: {trip?.days.flatMap(d => d.items).find(i => i.id === stop.existingStopId)?.title} · {trip?.days.flatMap(d => d.items).find(i => i.id === stop.existingStopId)?.startTime || translate(locale, "aiPlanner", "anyTime")}</p>}{stop.location && <p>{stop.location}</p>}{stop.estimate && <span className="ai-plan-estimate">{stop.estimate} {stop.currency} {translate(locale, "aiPlanner", "estimated")}</span>}{duplicate && <p className="ai-plan-warning">{translate(locale, "aiPlanner", "aStopWithThisNameAlreadyExistsOnThisDate")}</p>}</div><Button variant="ghost" size="icon" className="ai-plan-stop-toggle" aria-expanded={edit === key} aria-label={translate(locale, "aiPlanner", "editStop", { title: stop.title })} onClick={() => setEdit(edit === key ? null : key)}><ChevronDown aria-hidden="true" /></Button></div>
              {edit !== key && stop.notes && <p className="ai-plan-stop-notes">{stop.notes}</p>}
              {edit === key && <div className="ai-plan-stop-editor">
                <label className="app-field"><span>{translate(locale, "aiPlanner", "stopName")}</span><Input value={stop.title} maxLength={140} onChange={e => updateStop(d, s, { title: e.target.value })} /></label>
                <div className="app-field"><label id={`category-${key}`}>{translate(locale, "aiPlanner", "category")}</label><Select value={stop.category} onValueChange={category => updateStop(d, s, { category })}><SelectTrigger aria-labelledby={`category-${key}`}><SelectValue /></SelectTrigger><SelectContent>{aiCategories.map(category => <SelectItem key={category} value={category}>{getMessages(locale).copy.aiPlanner.aiCategories[category]}</SelectItem>)}</SelectContent></Select></div>
                <div className="ai-plan-fields">{(["startTime", "endTime"] as const).map((field, i) => <label key={field} className="app-field"><span>{i ? translate(locale, "aiPlanner", "endTime") : translate(locale, "aiPlanner", "startTime")}</span><ClearableDateTimeInput type="time" value={stop[field]} onValueChange={value => updateStop(d, s, { [field]: value })} locale={locale} /></label>)}</div>
                <label className="app-field"><span>{translate(locale, "aiPlanner", "location")}</span><Input value={stop.location} maxLength={200} onChange={e => updateStop(d, s, { location: e.target.value })} /></label>
                <label className="app-field"><span>{translate(locale, "aiPlanner", "notes")}</span><textarea value={stop.notes} maxLength={5000} rows={3} onChange={e => updateStop(d, s, { notes: e.target.value })} /></label>
                <label className="app-field"><span>{translate(locale, "aiPlanner", "googleMapsLink")}</span><Input type="url" value={stop.googleMapsUrl} onChange={e => updateStop(d, s, { googleMapsUrl: e.target.value })} /></label>
                <div className="ai-plan-fields"><label className="app-field"><span>{translate(locale, "aiPlanner", "groupEstimate")}</span><Input inputMode="decimal" placeholder={translate(locale, "aiPlanner", "optional")} value={stop.estimate} onChange={e => updateStop(d, s, { estimate: e.target.value, currency: stop.currency || trip?.currency || "USD" })} /></label><div className="app-field"><label htmlFor={`currency-${key}`}>{translate(locale, "aiPlanner", "currency")}</label><CurrencyPicker id={`currency-${key}`} defaultValue={stop.currency || trip?.currency || "USD"} locale={locale} onChange={currency => updateStop(d, s, { currency })} /></div></div>
                <div className="ai-plan-stop-tools"><Button variant="outline" size="icon" disabled={!s} aria-label={translate(locale, "aiPlanner", "moveUp")} onClick={() => move(d, s, -1)}><ArrowUp /></Button><Button variant="outline" size="icon" disabled={s === day.stops.length - 1} aria-label={translate(locale, "aiPlanner", "moveDown")} onClick={() => move(d, s, 1)}><ArrowDown /></Button><Button variant="ghost" onClick={() => { setPlan({ ...plan, days: plan.days.map((value, i) => i === d ? { ...value, stops: value.stops.filter((_, j) => j !== s) } : value) }); setEdit(null); }}><Trash2 />{translate(locale, "aiPlanner", "remove")}</Button><Button variant="outline" onClick={() => setEdit(null)}>{translate(locale, "aiPlanner", "done")}</Button></div>
              </div>}
            </article>; })}
          </section>)}
        </div>}
      </div>
      <div className="app-dialog-footer ai-plan-footer">
        {discard ? <>
          <span>{translate(locale, "aiPlanner", "discardThisDraft")}</span>
          <Button variant="outline" onClick={() => setDiscard(false)}>{translate(locale, "aiPlanner", "keepEditing")}</Button>
          <Button variant="destructive" onClick={onClose}>{translate(locale, "aiPlanner", "discard")}</Button>
        </> : step === 0 ? <>
          <Button variant="ghost" onClick={() => go(1)}>{translate(locale, "aiPlanner", "iHaveAReply")}</Button>
          <Button onClick={preparePrompt}>{translate(locale, "aiPlanner", "preparePrompt")}<ArrowRight aria-hidden="true" /></Button>
        </> : <>
          <Button variant="ghost" disabled={pending} onClick={() => go(step - 1)}><ArrowLeft />{translate(locale, "aiPlanner", "back")}</Button>
          <Button disabled={pending || (step === 1 && !source.trim()) || (step === 2 && !count)} onClick={() => step === 1 ? review() : void save()}>
            {pending ? translate(locale, "aiPlanner", "saving") : step === 1 ? translate(locale, "aiPlanner", "reviewItinerary") : refine ? translate(locale, "aiPlanner", "applyChanges") : trip ? translate(locale, "aiPlanner", count === 1 ? "addOneStop" : "addManyStops", { count }) : translate(locale, "aiPlanner", "createTrip")}
            {step === 1 && <ArrowRight />}
          </Button>
        </>}
      </div>
    </AppDialog>
  </Dialog>;
}
