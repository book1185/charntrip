"use client";

import type { ReactNode } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";

export function TripSwitcher({ label, tripTitle, closeLabel, children }: {
  label: string;
  tripTitle: string;
  closeLabel: string;
  children: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" className="trip-switcher-trigger" aria-label={`${label}: ${tripTitle}`} title={tripTitle}>
          <MapPin className="trip-switcher-pin" aria-hidden="true" />
          <span className="grid min-w-0 gap-0.5 text-start leading-tight">
            <span className="block text-[11px] font-normal text-muted-foreground">{label}</span>{" "}
            <strong className="block truncate text-[13px] font-semibold">{tripTitle}</strong>
          </span>
          <ChevronDown className="trip-switcher-chevron size-3.5" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <AppDialog title={label} closeLabel={closeLabel} placement="bottom" className="trip-switcher-dialog">
        {children}
      </AppDialog>
    </Dialog>
  );
}
