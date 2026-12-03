import { cookies } from "next/headers";
import type { Locale } from "./messages";
export { getMessages } from "./messages";
export type { Locale, Messages } from "./messages";

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get("language")?.value;
  return value === "th" ? "th" : "en";
}
