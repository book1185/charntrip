import en from "@/locales/en.json";
import th from "@/locales/th.json";

export type Locale = "en" | "th";
export type Messages = typeof en;

type CopyNamespaces = keyof Messages["copy"];
type CopyMessageKey<Namespace extends CopyNamespaces> = Extract<{
  [Key in keyof Messages["copy"][Namespace]]: Messages["copy"][Namespace][Key] extends string ? Key : never;
}[keyof Messages["copy"][Namespace]], string>;

const missingMessages = new Set<string>();

export function getMessages(locale: Locale | string): Messages {
  return locale === "th" || locale.startsWith("th") ? th : en;
}

export function translate<Namespace extends CopyNamespaces>(
  locale: Locale | string | boolean,
  namespace: Namespace,
  key: CopyMessageKey<Namespace>,
  values?: Record<string, string | number>,
): string {
  const language = typeof locale === "boolean" ? (locale ? "th" : "en") : locale;
  const localizedCopy = getMessages(language).copy[namespace] as Record<string, unknown> | undefined;
  const englishCopy = getMessages("en").copy[namespace] as Record<string, unknown> | undefined;
  const localizedMessage = localizedCopy?.[key];
  const englishMessage = englishCopy?.[key];
  const message = typeof localizedMessage === "string"
    ? localizedMessage
    : typeof englishMessage === "string"
      ? englishMessage
      : getMessages(language).copy.serverErrors.checkDetailsTryAgain;

  if (typeof localizedMessage !== "string" && typeof englishMessage !== "string" && process.env.NODE_ENV !== "production") {
    const missingKey = `${namespace}.${String(key)}`;
    if (!missingMessages.has(missingKey)) {
      missingMessages.add(missingKey);
      console.error(`[messages] Missing translation: ${missingKey}`);
    }
  }

  return message.replace(/\{([A-Za-z][A-Za-z0-9]*)\}/g, (placeholder, name: string) => {
    const value = values?.[name];
    return value === undefined ? placeholder : String(value);
  });
}
