import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { isGoogleAuthConfigured } from "@/lib/auth";
import { getLocale, getMessages } from "@/lib/locale";
import { translate } from "@/lib/messages";
import { ToastOnMount } from "@/components/ui/toast";

export const metadata: Metadata = { title: "Log in · Charntrip" };
export const instant = false;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const locale = await getLocale();
  const { error } = await searchParams;
  const message = error === "auth_not_configured"
    ? translate(locale, "authForm", "googleSignInUnavailable")
    : error ? translate(locale, "authForm", "googleSignInFailed") : null;
  return <>
    {message && <ToastOnMount message={message} kind="error" clearParams="error" />}
    <AuthPage configured={isGoogleAuthConfigured()} mode="login" locale={locale} messages={getMessages(locale)} />
  </>;
}
