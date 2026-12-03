import { getMessages } from "@/lib/messages";

export const DEFAULT_TRIP_CURRENCY = "USD";

export const supportedCurrencies = Intl.supportedValuesOf("currency");
const englishAliases = getMessages("en").copy.currencyPicker.commonAliases as Record<string, string[]>;
const thaiAliases = getMessages("th").copy.currencyPicker.commonAliases as Record<string, string[]>;
const commonCurrencyNames = Object.fromEntries(
  [...new Set([...Object.keys(englishAliases), ...Object.keys(thaiAliases)])]
    .map((code) => [code, [...(englishAliases[code] ?? []), ...(thaiAliases[code] ?? [])]]),
) as Record<string, string[]>;
const currencyCodes = new Set(supportedCurrencies);
const currencyNameCodes = new Map<string, Set<string>>();
const currencyLabels = {
  en: new Intl.DisplayNames(["en"], { type: "currency" }),
  th: new Intl.DisplayNames(["th"], { type: "currency" }),
};

export function currencyName(code: string, locale: string) {
  return /^[A-Z]{3}$/.test(code)
    ? (locale.startsWith("th") ? currencyLabels.th : currencyLabels.en).of(code) ?? code
    : code;
}

export function currencyMatches(code: string, query: string) {
  const search = normalizeCurrencyName(query);
  return [code, currencyName(code, "en"), currencyName(code, "th"), ...(commonCurrencyNames[code] ?? [])]
    .some((label) => normalizeCurrencyName(label).includes(search));
}

for (const [code, aliases] of Object.entries(commonCurrencyNames)) {
  for (const alias of aliases) currencyNameCodes.set(normalizeCurrencyName(alias), new Set([code]));
}

for (const displayNames of Object.values(currencyLabels)) {

  for (const code of currencyCodes) {
    const name = displayNames.of(code);
    if (!name || name === code) continue;

    const normalizedName = normalizeCurrencyName(name);
    const shortName = normalizeCurrencyName(name.split(/\s+/).at(-1) ?? name);
    for (const alias of new Set([normalizedName, shortName])) {
      const matches = currencyNameCodes.get(alias) ?? new Set<string>();
      matches.add(code);
      currencyNameCodes.set(alias, matches);
    }
  }
}

function normalizeCurrencyName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("en")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function parseCurrency(value: unknown) {
  const input = typeof value === "string" ? value.trim() : "";
  const code = input.toUpperCase();
  if (/^[A-Z]{3}$/.test(code) && currencyCodes.has(code)) return code;

  const name = normalizeCurrencyName(input);
  const matches = currencyNameCodes.get(name);
  if (matches?.size === 1) return [...matches][0];

  const singularName = name.endsWith("s") ? name.slice(0, -1) : name;
  const singularMatches = currencyNameCodes.get(singularName);
  return singularMatches?.size === 1 ? [...singularMatches][0] : null;
}
