import { translate } from "@/lib/messages";
import { googleMapsSearchUrl, normalizeGoogleMapsUrl } from "@/lib/google-maps";

type MapLinkProps = {
  location?: string;
  googleMapsUrl?: string | null;
  locale?: string;
  className?: string;
};

export { googleMapsSearchUrl };

export function MapLink({ location, googleMapsUrl, locale = "en", className }: MapLinkProps) {
  const place = location?.trim() ?? "";
  const customUrl = normalizeGoogleMapsUrl(googleMapsUrl ?? "");
  if (!place && !customUrl) return null;
  const fallbackText = translate(locale === "th", "mapLink", "openGoogleMaps");
  const label = place
    ? translate(locale === "th", "mapLink", "openPlaceInGoogleMaps", { "place": place })
    : fallbackText;
  const href = customUrl ?? googleMapsSearchUrl(place);

  return <a
    className={["inline-action-link", "map-link", className].filter(Boolean).join(" ")}
    href={href}
    target="_blank"
    rel="noreferrer"
    aria-label={label}
    title={label}
  >
    <span>{place || fallbackText}</span>
  </a>;
}
