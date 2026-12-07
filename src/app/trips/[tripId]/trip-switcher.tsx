"use client";

import type { ReactNode } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { usePathname } from "next/navigation";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";

export function TripSwitcher({ label, tripTitle, tripTitles, closeLabel, children }: {
  label: string;
  tripTitle: string;
  tripTitles: { id: string; title: string }[];
  closeLabel: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const activeTripId = pathname.split("/")[2];
  const activeTripTitle = tripTitles.find(({ id }) => id === activeTripId)?.title ?? tripTitle;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" className="trip-switcher-trigger" aria-label={`${label}: ${activeTripTitle}`} title={activeTripTitle}>
          <MapPin className="trip-switcher-pin" aria-hidden="true" />
          <span className="grid min-w-0 gap-0.5 text-start leading-tight">
            <span className="trip-switcher-label block text-[11px] font-normal text-muted-foreground">{label}</span>
            <strong className="trip-switcher-trip-name block truncate text-[13px] font-semibold">{activeTripTitle}</strong>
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
