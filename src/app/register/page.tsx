import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { isGoogleAuthConfigured } from "@/lib/auth";
import { getLocale, getMessages } from "@/lib/locale";

export const metadata: Metadata = { title: "Create an account · Charntrip" };
export const instant = false;

export default async function RegisterPage() {
  const locale = await getLocale();
  return <AuthPage configured={isGoogleAuthConfigured()} mode="register" locale={locale} messages={getMessages(locale)} />;
}
