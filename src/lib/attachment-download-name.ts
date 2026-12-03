import { TRIP_FILE_TYPES } from "@/lib/trip-file-types";

const FILE_EXTENSIONS = new Set([...Object.values(TRIP_FILE_TYPES), "jpeg", "jpe"]);

export function attachmentDownloadName(label: string, contentType: string, storedFileName: string) {
  const safeLabel = label.replace(/[\r\n"\\]/g, "_");
  const existingExtension = [...FILE_EXTENSIONS].find((extension) => safeLabel.toLowerCase().endsWith(`.${extension}`));
  const baseName = existingExtension ? safeLabel.slice(0, -(existingExtension.length + 1)) : safeLabel;
  const extension = TRIP_FILE_TYPES[contentType as keyof typeof TRIP_FILE_TYPES] ?? storedFileName.split(".").at(-1) ?? "file";
  return `${baseName || "attachment"}.${extension}`;
}

