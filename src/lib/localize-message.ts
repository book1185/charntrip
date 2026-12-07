import { getMessages, translate } from "@/lib/messages";

type ServerErrorKey =
  | "maximumTripDays"
  | "unknownField"
  | "invalidValue"
  | "invalidDataType"
  | "orderEntry"
  | "duplicateEntry"
  | "bookingAddsDays"
  | "attachmentFile"
  | "checkDetailsTryAgain";

export function localizeUserMessage(message: string | undefined, locale: string, fallback?: string): string | undefined {
  if (!message) return message;

  const errors = getMessages(locale).copy.serverErrors;
  const exact = errors.exact as Record<string, string>;
  if (exact[message]) return exact[message];

  const range = message.match(/^Trips can span up to (\d+) consecutive days\.$/);
  if (range) return translate(locale, "serverErrors", "maximumTripDays", { count: range[1] });
  if (!locale.startsWith("th")) return message;

  const traveler = message.match(/^(Unknown|Ambiguous) traveler in ([\w.]+): ([\s\S]+)\. (?:Add them to travelers or use a saved traveler ID|Use a traveler ID)\.$/);
  if (traveler) return translate(locale, "serverErrors", traveler[1] === "Unknown" ? "unknownTraveler" : "ambiguousTraveler", { field: traveler[2], reference: traveler[3] });
  if (/^Unknown (.+) field:/.test(message)) return translate(locale, "serverErrors", "unknownField");
  if (/^Invalid (.+):/.test(message)) return translate(locale, "serverErrors", "invalidValue");
  if (/ must be (an object|a list|text|an amount)\.?$/.test(message)) return translate(locale, "serverErrors", "invalidDataType");
  if (/^Order entry .* is missing from this day or repeated\.$/.test(message)) return translate(locale, "serverErrors", "orderEntry");
  if (/^Duplicate entry:/.test(message)) return translate(locale, "serverErrors", "duplicateEntry");
  if (/^This booking adds days /.test(message)) return translate(locale, "serverErrors", "bookingAddsDays");
  if (/^\w+\.(jpg|jpeg|png|webp|avif|gif|heic|heif|pdf|docx?|xlsx?|pptx?|csv|txt|ics|zip):/.test(message)) return translate(locale, "serverErrors", "attachmentFile");
  return fallback ?? translate(locale, "serverErrors", "checkDetailsTryAgain");
}
