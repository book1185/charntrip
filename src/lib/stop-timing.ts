import { addCalendarDays, parseDateKey } from "./trip-dates";

const HOUR_MS = 3_600_000;

export function validTimeZone(value: string) {
  if (!/^[A-Za-z][A-Za-z0-9_+/-]{0,79}$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function wallTime(date: string, time: string) {
  return Date.parse(`${date}T${time}:00Z`);
}

function possibleInstants(date: string, time: string, timeZone: string): number[] {
  const wanted = wallTime(date, time);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const localValue = (instant: number) => {
    const fields = Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, value]));
    return Date.parse(`${fields.year.padStart(4, "0")}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}:${fields.second}Z`);
  };
  // Sample offsets on both sides of the wall time so a clock change can yield two matches or none.
  const offsets = new Set([-36, -12, 0, 12, 36].map((hours) => {
    const sample = wanted + hours * HOUR_MS;
    return localValue(sample) - sample;
  }));
  return [...offsets].map((offset) => wanted - offset).filter((instant) => Number.isFinite(instant) && localValue(instant) === wanted);
}

export type StopTiming = {
  startTime: string | null;
  endTime: string | null;
  endDayOffset: number;
  startTimeZone: string | null;
  endTimeZone: string | null;
};

export function validateStopTiming(date: string, timing: StopTiming): Record<string, string> | undefined {
  const { startTime, endTime, endDayOffset, startTimeZone, endTimeZone } = timing;
  const endDate = addCalendarDays(date, endDayOffset);
  if (!parseDateKey(endDate)) return { endDate: "Choose a valid end date." };
  const start = startTime && startTimeZone ? possibleInstants(date, startTime, startTimeZone) : null;
  const end = endTime && endTimeZone ? possibleInstants(endDate, endTime, endTimeZone) : null;
  if (start?.length === 0) return { startTime: "This time does not occur on that date in the start time zone." };
  if (end?.length === 0) return { endTime: "This time does not occur on that date in the end time zone." };
  if (start && end && Math.max(...end) < Math.min(...start)) return { endTime: "The end must be after the start in the selected time zones." };
  if (!startTime || !endTime || (start && end)) return;
  if (endDayOffset < 0) return { endTimeZone: "Choose both time zones when the local end date is before the start date." };
  if (!start && !end && endDayOffset === 0 && endTime < startTime) return { endTime: "Choose a later end time or set a different end date or time zones." };
}

export function stopDurationMinutes(date: string, timing: StopTiming) {
  const { startTime, endTime, endDayOffset, startTimeZone, endTimeZone } = timing;
  if (!startTime || !endTime || !startTimeZone || !endTimeZone || !validTimeZone(startTimeZone) || !validTimeZone(endTimeZone)) return null;
  const start = possibleInstants(date, startTime, startTimeZone);
  const end = possibleInstants(addCalendarDays(date, endDayOffset), endTime, endTimeZone);
  if (start.length !== 1 || end.length !== 1 || end[0] < start[0]) return null;
  return Math.round((end[0] - start[0]) / 60_000);
}
