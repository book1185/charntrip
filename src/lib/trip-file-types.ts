export const TRIP_IMAGE_TYPES = {
  "image/avif": "avif",
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export const TRIP_FILE_TYPES = {
  ...TRIP_IMAGE_TYPES,
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.ms-excel": "xls",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "application/zip": "zip",
  "text/calendar": "ics",
  "text/csv": "csv",
  "text/plain": "txt",
} as const;

export const MAX_TRIP_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_TRIP_FILE_BYTES = 15 * 1024 * 1024;
export const TRIP_FILE_ACCEPT = Object.keys(TRIP_FILE_TYPES).join(",");

const MIME_BY_EXTENSION = new Map<string, string>(Object.entries(TRIP_FILE_TYPES).map(([mime, extension]) => [extension, mime]));

export function tripFileContentType(file: Pick<File, "name" | "type">) {
  const declared = file.type.trim().toLowerCase();
  if (Object.hasOwn(TRIP_FILE_TYPES, declared)) return declared;
  const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION.get(extension) ?? "";
}

export function isTripImageType(contentType: string) {
  return contentType.startsWith("image/") && Object.hasOwn(TRIP_FILE_TYPES, contentType);
}
