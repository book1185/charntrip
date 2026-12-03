import { cookies } from "next/headers";
import en from "@/locales/en.json";
import th from "@/locales/th.json";

export type Locale = "en" | "th";
export type Messages = typeof en;

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get("language")?.value;
  return value === "th" ? "th" : "en";
}

export function getMessages(locale: Locale): Messages {
  return locale === "th" ? th : en;
}
