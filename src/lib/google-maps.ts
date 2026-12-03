const GOOGLE_MAPS_DOMAIN = /^(?:(?:www|maps)\.)?google\.[a-z]{2,3}(?:\.[a-z]{2,3})?$/;

export function normalizeGoogleMapsUrl(value: string) {
  const raw = value.trim();
  if (!raw) return null;

  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (host === "maps.app.goo.gl") return url.toString();
    if (host === "goo.gl") return /^\/maps(?:\/|$)/i.test(url.pathname) ? url.toString() : null;
    if (!GOOGLE_MAPS_DOMAIN.test(host)) return null;

    const mapQuery = ["q", "query", "ll", "cid", "ftid", "daddr", "destination"].some((key) => url.searchParams.has(key));
    return url.pathname.toLowerCase().startsWith("/maps") || mapQuery ? url.toString() : null;
  } catch {
    return null;
  }
}

export function googleMapsSearchUrl(location: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.trim())}`;
}
