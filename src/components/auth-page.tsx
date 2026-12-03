import { TravelIllustration } from "./travel-illustration";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { TravelPreview } from "@/components/travel-preview";
import { AuthForm } from "@/components/auth-form";
import type { Locale, Messages } from "@/lib/locale";

export function AuthPage({ mode, configured, locale, messages: t }: { mode: "login" | "register"; configured: boolean; locale: Locale; messages: Messages }) {
  const isRegister = mode === "register";

  return (
    <div className="auth-page">
      <AppHeader language={locale} page="auth" />
      <main className="auth-layout">
        <TravelPreview locale={locale} />
        <div className="auth-panel">
          <TravelIllustration variant="plan" className="auth-panel-art" />
          <h1>{isRegister ? t.registerTitle : t.loginTitle}</h1>
          <p>{isRegister ? t.registerDescription : t.loginDescription}</p>
          <AuthForm configured={configured} messages={t} />
          <Link className="auth-alternate" href={isRegister ? "/login" : "/register"}>{isRegister ? t.alreadyAccount : t.planFirstTrip}</Link>
        </div>
      </main>
    </div>
  );
}
