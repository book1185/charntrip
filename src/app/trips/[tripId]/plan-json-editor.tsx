"use client";

import { translate } from "@/lib/messages";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Braces, CircleHelp, Download, FolderOpen, MessageSquareText } from "lucide-react";
import { useRouter } from "next/navigation";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, OverflowMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AiPlanner } from "./ai-planner";
import { applyTripJson } from "./actions";
import { exportTripPlan } from "./plan-json";
import { localizeUserMessage } from "@/lib/localize-message";
import { useToast } from "@/components/ui/toast";
import type { TripRecord } from "./types";

function starterPlan(locale: string) {
  return {
    version: 1,
    trip: { title: translate(locale, "planJsonEditor", "starterTripTitle") },
    travelers: [{ id: "new:alex", name: translate(locale, "planJsonEditor", "starterTravelerName") }],
    days: [{ date: "2026-12-01", travelers: "all", order: ["stop:new:lunch"] }],
    bookings: [],
    stops: [{ id: "new:lunch", date: "2026-12-01", title: translate(locale, "planJsonEditor", "starterStopTitle"), category: "FOOD" }],
    costs: [],
  };
}

function renderInlineCode(text: string) {
  return text.split(/`([^`]+)`/g).map((part, index) => index % 2
    ? <code key={index}>{part}</code>
    : part);
}

export function TripLibraryOptions({ label, optionsLabel, locale }: { label: string; optionsLabel: string; locale: string }) {
  const [open, setOpen] = useState<"json" | "ai" | null>(null);
  return <>
    <DropdownMenu>
      <OverflowMenuTrigger label={optionsLabel} className="trip-library-overflow-trigger" />
      <DropdownMenuContent aria-label={optionsLabel}>
        <DropdownMenuItem onSelect={() => setOpen("ai")}><MessageSquareText aria-hidden="true" />{translate(locale, "aiPlanner", "planWithAi")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setOpen("json")}><Braces aria-hidden="true" />{label}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {open === "json" && <PlanJsonEditor trip={null} locale={locale} onClose={() => setOpen(null)} />}
    {open === "ai" && <AiPlanner trip={null} locale={locale} onClose={() => setOpen(null)} />}
  </>;
}

export function PlanJsonEditor({ trip, onClose, locale }: { trip: TripRecord | null; onClose: () => void; locale: string }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [source, setSource] = useState(() => trip ? exportTripPlan(trip) : JSON.stringify(starterPlan(locale), null, 2));
  const [pending, setPending] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [message, setMessage] = useState("");
  const toast = useToast();
  const thai = locale === "th";

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || readingFile) return;
    if (!confirmRemoval) {
      try {
        const remove = JSON.parse(source)?.remove;
        if (["costs", "stops", "bookings"].some((key) => Array.isArray(remove?.[key]) && remove[key].length > 0)) {
          setConfirmRemoval(true);
          return;
        }
      } catch {
        // The server reports syntax errors in the same format as other import errors.
      }
    }
    setPending(true);
    setMessage("");
    try {
      const result = await applyTripJson(trip?.id ?? null, source);
      if (!result.ok) {
        toast({ kind: "error", message: localizeUserMessage(result.error, locale, translate(thai, "planJsonEditor", "checkThePlanAndTryAgain")) ?? translate(thai, "planJsonEditor", "checkThePlanAndTryAgain") });
        return;
      }
      toast({ kind: "success", message: translate(locale, "planJsonEditor", trip ? "planUpdated" : "tripImported") });
      onClose();
      if (!trip && result.tripId) router.push(`/trips/${result.tripId}`);
      else router.refresh();
    } catch {
      toast({ kind: "error", message: translate(thai, "planJsonEditor", "couldNotSavePlanTryAgain") });
    } finally {
      setPending(false);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([source], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "trip-plan.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function openFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (file.size > 900_000) {
      setMessage(translate(thai, "planJsonEditor", "chooseASmallerJsonFile"));
      return;
    }
    setReadingFile(true);
    setMessage("");
    try {
      const contents = await file.text();
      if (contents.length > 450_000) {
        setMessage(translate(thai, "planJsonEditor", "chooseAJsonFileUnder450000Characters"));
        return;
      }
      setSource(contents);
      setConfirmRemoval(false);
    } catch {
      setMessage(translate(thai, "planJsonEditor", "couldNotReadThatFile"));
    } finally {
      setReadingFile(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <AppDialog title={trip ? (translate(thai, "planJsonEditor", "editTripJson")) : (translate(thai, "planJsonEditor", "importTrip"))} icon={<Braces />} description={translate(thai, "planJsonEditor", "reviewTheFullTripPlanAsStructuredText")} className="plan-json-dialog" placement="editor" closeLabel={translate(thai, "planJsonEditor", "closeJsonEditor")}>
        <form id="trip-plan-json" className="app-dialog-body plan-json-form" onSubmit={apply}>
          <div className="plan-json-tools">
            <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={openFile} />
              <Button type="button" variant="ghost" disabled={pending || readingFile} onClick={() => fileInput.current?.click()}>
              <FolderOpen aria-hidden="true" />{readingFile ? (translate(thai, "planJsonEditor", "opening")) : (translate(thai, "planJsonEditor", "openFile"))}
            </Button>
            <Button type="button" variant="ghost" disabled={readingFile || !source.trim()} onClick={download}>
              <Download aria-hidden="true" />{translate(thai, "planJsonEditor", "download")}
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button className="plan-json-help-trigger" type="button" variant="ghost" size="icon" aria-label={translate(thai, "planJsonEditor", "jsonFormat")}><CircleHelp aria-hidden="true" /></Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="plan-json-help">
                <h3>{translate(thai, "planJsonEditor", "jsonFormat")}</h3>
                <ul>
                  <li>{renderInlineCode(translate(locale, "planJsonEditor", "helpSavedIds"))}</li>
                  <li>{renderInlineCode(translate(locale, "planJsonEditor", "helpDayTravelers"))}</li>
                  <li>{renderInlineCode(translate(locale, "planJsonEditor", "helpDayOrder"))}</li>
                  <li>{renderInlineCode(translate(locale, "planJsonEditor", "helpOvernightStops"))}</li>
                  <li>{renderInlineCode(translate(locale, "planJsonEditor", "helpMapUrls"))}</li>
                  <li>{renderInlineCode(translate(locale, "planJsonEditor", "helpIcons"))}</li>
                  <li>{renderInlineCode(translate(locale, "planJsonEditor", "helpPrices"))}</li>
                  <li>{renderInlineCode(translate(locale, "planJsonEditor", "helpRemove"))}</li>
                </ul>
              </PopoverContent>
            </Popover>
          </div>
          <textarea className="plan-json-input" aria-label={translate(thai, "planJsonEditor", "tripPlanJson")} spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off"
            value={source} onChange={(event) => {
              setSource(event.target.value);
              setConfirmRemoval(false);
              setMessage("");
            }} disabled={pending || readingFile} required />
          {(confirmRemoval || message) && <div className="plan-json-feedback">
            {confirmRemoval && <p role="alert">{renderInlineCode(translate(locale, "planJsonEditor", "confirmRemoval"))}</p>}
            {message && <p role="alert">{message}</p>}
          </div>}
        </form>
        <div className="app-dialog-footer plan-json-footer">
          <Button type="submit" form="trip-plan-json" disabled={pending || readingFile}>{pending ? (translate(thai, "planJsonEditor", "saving")) : confirmRemoval ? (translate(thai, "planJsonEditor", "saveAndRemoveRecords")) : trip ? (translate(thai, "planJsonEditor", "applyChanges")) : (translate(thai, "planJsonEditor", "createTrip"))}</Button>
        </div>
      </AppDialog>
    </Dialog>
  );
}
