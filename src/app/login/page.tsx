import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { isGoogleAuthConfigured } from "@/lib/auth";
import { getLocale, getMessages } from "@/lib/locale";

export const metadata: Metadata = { title: "Log in · elsewhere" };
export const instant = false;

export default async function LoginPage() {
  const locale = await getLocale();
  return <AuthPage configured={isGoogleAuthConfigured()} mode="login" locale={locale} messages={getMessages(locale)} />;
}
