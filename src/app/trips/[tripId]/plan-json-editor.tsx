"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Braces, CircleHelp, Download, FolderOpen, MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { applyTripJson } from "./actions";
import { exportTripPlan } from "./plan-json";
import type { TripRecord } from "./types";

const starterPlan = {
  version: 1,
  trip: { title: "New trip" },
  travelers: [{ id: "new:alex", name: "Alex" }],
  days: [{ date: "2026-12-01", travelers: "all", order: ["stop:new:lunch"] }],
  bookings: [],
  stops: [{ id: "new:lunch", date: "2026-12-01", title: "Lunch", category: "FOOD" }],
  costs: [],
};

export function TripLibraryOptions({ label, optionsLabel }: { label: string; optionsLabel: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="trip-library-overflow-trigger" aria-label={optionsLabel} title={optionsLabel}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={optionsLabel}>
        <DropdownMenuItem onSelect={() => setOpen(true)}><Braces aria-hidden="true" />{label}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {open && <PlanJsonEditor trip={null} onClose={() => setOpen(false)} />}
  </>;
}

export function PlanJsonEditor({ trip, onClose }: { trip: TripRecord | null; onClose: () => void }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [source, setSource] = useState(() => trip ? exportTripPlan(trip) : JSON.stringify(starterPlan, null, 2));
  const [pending, setPending] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [message, setMessage] = useState("");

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
        setMessage(result.error ?? "Check the plan and try again.");
        return;
      }
      onClose();
      if (!trip && result.tripId) router.push(`/trips/${result.tripId}`);
      else router.refresh();
    } catch {
      setMessage("The request failed. Close and reopen the editor to check the saved plan before retrying.");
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
      setMessage("Choose a smaller JSON file.");
      return;
    }
    setReadingFile(true);
    setMessage("");
    try {
      const contents = await file.text();
      if (contents.length > 450_000) {
        setMessage("Choose a JSON file under 450,000 characters.");
        return;
      }
      setSource(contents);
      setConfirmRemoval(false);
    } catch {
      setMessage("Could not read that file.");
    } finally {
      setReadingFile(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <AppDialog title={trip ? "Edit trip JSON" : "Import trip"} icon={<Braces />} description="Review the full trip plan as structured text." className="plan-json-dialog" placement="editor" closeLabel="Close JSON editor">
        <form id="trip-plan-json" className="app-dialog-body plan-json-form" onSubmit={apply}>
          <div className="plan-json-tools">
            <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={openFile} />
            <Button type="button" variant="ghost" disabled={pending || readingFile} onClick={() => fileInput.current?.click()}>
              <FolderOpen aria-hidden="true" />{readingFile ? "Opening…" : "Open file"}
            </Button>
            <Button type="button" variant="ghost" disabled={readingFile || !source.trim()} onClick={download}>
              <Download aria-hidden="true" />Download
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button className="plan-json-help-trigger" type="button" variant="ghost" size="icon" aria-label="JSON format"><CircleHelp aria-hidden="true" /></Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="plan-json-help">
                <h3>JSON format</h3>
                <ul>
                  <li>Keep saved IDs for updates. Use IDs like <code>new:maya</code> for new records.</li>
                  <li>Set a day’s <code>travelers</code> to <code>&quot;all&quot;</code> or a list of IDs. A stop follows its day when its travelers field is <code>null</code>.</li>
                  <li>List <code>stop:&lt;id&gt;</code> and <code>booking:&lt;id&gt;</code> in the day’s <code>order</code>. Update the affected lists when moving a card.</li>
                  <li>For an overnight or cross-zone stop, use an <code>endDate</code> and optional <code>startTimeZone</code> and <code>endTimeZone</code> such as <code>Asia/Tokyo</code>.</li>
                  <li>Add a stop or booking’s <code>googleMapsUrl</code> to open its exact map pin.</li>
                  <li>Set a stop’s <code>icon</code> to an icon choice or <code>&quot;DEFAULT&quot;</code> to use its category icon.</li>
                  <li>To include a price, use <code>amount</code>, <code>perTraveler</code> with selected travelers, or <code>shares</code> by traveler ID.</li>
                  <li>Include complete records for your edits. Use <code>remove</code> for deliberate deletions.</li>
                </ul>
              </PopoverContent>
            </Popover>
          </div>
          <textarea className="plan-json-input" aria-label="Trip plan JSON" spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off"
            value={source} onChange={(event) => {
              setSource(event.target.value);
              setConfirmRemoval(false);
              setMessage("");
            }} disabled={pending || readingFile} required />
          {(confirmRemoval || message) && <div className="plan-json-feedback">
            {confirmRemoval && <p role="alert">Review the <code>remove</code> section before saving. Deleting a cost also deletes its payments.</p>}
            {message && <p role="alert">{message}</p>}
          </div>}
        </form>
        <div className="app-dialog-footer plan-json-footer">
          <Button type="submit" form="trip-plan-json" disabled={pending || readingFile}>{pending ? "Saving…" : confirmRemoval ? "Save and remove records" : trip ? "Apply changes" : "Create trip"}</Button>
        </div>
      </AppDialog>
    </Dialog>
  );
}
