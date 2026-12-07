export type ResourceUrlKind = "auto" | "photo" | "pdf" | "link";
export const MAX_PHOTO_URLS = 8;

const resourceLabelPrefix = /^\[(photo|pdf|link)\](?:\s|$)/i;

export function decodeResourceLabel(value: string): { kind: ResourceUrlKind; label: string } {
  const match = value.match(resourceLabelPrefix);
  if (!match) return { kind: "auto", label: value };
  return {
    kind: match[1].toLowerCase() as Exclude<ResourceUrlKind, "auto">,
    label: value.slice(match[0].length).trim(),
  };
}

export function encodeResourceLabel(kind: ResourceUrlKind, label: string) {
  const trimmed = label.trim();
  return kind === "auto" ? trimmed : `[${kind}]${trimmed ? ` ${trimmed}` : ""}`;
}

export function inferResourceUrlKind(value: string): ResourceUrlKind {
  try {
    const parsed = new URL(value, "https://example.invalid");
    const path = parsed.pathname.toLowerCase();
    if (/\.(?:avif|gif|jpe?g|png|webp)$/.test(path)) return "photo";
    if (/\.pdf$/.test(path)) return "pdf";

    const format = parsed.searchParams.get("format")
      ?? parsed.searchParams.get("fm")
      ?? parsed.searchParams.get("ext")
      ?? parsed.searchParams.get("type")
      ?? parsed.searchParams.get("mime");
    if (format && /^(?:image(?:\/(?:avif|gif|jpe?g|png|webp))?|avif|gif|jpe?g|png|webp)$/i.test(format)) return "photo";

    // Many photo hosts use extensionless CDN URLs. Their path or host still
    // identifies the resource as an image even when the URL has no suffix.
    if (/(?:^|\/)(?:images?|photos?|img|media|gallery|thumbnails?)(?:\/|$)/i.test(path)) return "photo";
    if (/^(?:images?|img|photos?)\./i.test(parsed.hostname)
      || /(?:^|\.)bstatic\.com$/i.test(parsed.hostname)
      || /(?:^|\.)googleusercontent\.com$/i.test(parsed.hostname)
      || /(?:^|\.)cloudinary\.com$/i.test(parsed.hostname)) return "photo";
  } catch {
    // An incomplete URL stays in automatic mode until it can be checked.
  }
  return "auto";
}

export function isPhotoResourceUrl(label: string, url: string) {
  if (!url.trim()) return false;
  const decoded = decodeResourceLabel(label);
  const kind = decoded.kind === "auto" ? inferResourceUrlKind(url) : decoded.kind;
  return kind === "photo";
}

export function resourceUrlHasFileExtension(value: string) {
  try {
    const path = new URL(value, "https://example.invalid").pathname;
    const filename = path.split("/").filter(Boolean).at(-1) ?? "";
    return /\.[a-z0-9]{1,10}$/i.test(filename);
  } catch {
    return false;
  }
}

export function resourceDisplayLabel(value: string, url: string) {
  const decoded = decodeResourceLabel(value);
  if (decoded.label) return decoded.label;
  if (decoded.kind === "auto" && value) return value;
  try {
    const parsed = new URL(url, "https://example.invalid");
    const filename = decodeURIComponent(parsed.pathname.split("/").filter(Boolean).at(-1) ?? "");
    return filename || (parsed.origin === "https://example.invalid" ? url : parsed.hostname);
  } catch {
    return url;
  }
}

export function isPrivateTripImageUrl(value: string, tripId: string) {
  const prefix = `/api/trips/${encodeURIComponent(tripId)}/images/`;
  return value.startsWith(prefix) && /^[0-9a-f-]{36}\.(?:avif|gif|jpg|png|webp)$/.test(value.slice(prefix.length));
}

export function firstPhotoUrl(imageUrl: string | null | undefined, links: Array<{ label: string; url: string }> = []) {
  if (imageUrl) {
    const kind = inferResourceUrlKind(imageUrl);
    if (kind === "photo" || (kind === "auto" && !resourceUrlHasFileExtension(imageUrl))) return imageUrl;
  }
  for (const link of links) {
    const decoded = decodeResourceLabel(link.label);
    if (decoded.kind === "photo" || (decoded.kind === "auto" && inferResourceUrlKind(link.url) === "photo")) return link.url;
  }
  return null;
}
