import type { ReactNode } from "react";
import { formatDriveDuration } from "@/lib/drive-planning";
import { translate } from "@/lib/messages";
import { cn } from "@/lib/utils";
import type { ItemRecord } from "@/app/trips/[tripId]/types";

type DriveDetails = Pick<ItemRecord, "driveDurationMinutes" | "driveDistanceKm" | "driveBufferMinutes">;

export function DriveSummary({ drive, locale, className, children }: {
  drive: DriveDetails;
  locale: string;
  className?: string;
  children?: ReactNode;
}) {
  const { driveDurationMinutes, driveDistanceKm, driveBufferMinutes } = drive;
  const duration = driveDurationMinutes === null ? null : translate(locale, "plannerClient", "driveTimeSummary", {
    duration: formatDriveDuration(driveDurationMinutes, locale),
  });
  const distance = driveDistanceKm === null ? null : new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "kilometer",
    unitDisplay: "short",
    maximumFractionDigits: 1,
  }).format(driveDistanceKm);
  const buffer = driveBufferMinutes !== null && driveBufferMinutes > 0 ? translate(locale, "plannerClient", "extraTimeTotal", {
    duration: formatDriveDuration(driveBufferMinutes, locale),
  }) : null;
  const summary = [duration, distance].filter(Boolean).join(" · ");

  if (!summary && !buffer && !children) return null;

  return (
    <div className={cn("flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5", className)}>
      {summary && <span className="font-medium text-foreground">{summary}</span>}
      {buffer && <span className="text-muted-foreground">{summary ? `(${buffer})` : buffer}</span>}
      {children}
    </div>
  );
}
