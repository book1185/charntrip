import Link from "next/link";
import { connection } from "next/server";
import { AppHeader } from "@/components/app-header";
import { TravelPreview } from "@/components/travel-preview";
import { SamplePlannerIllustration } from "@/components/sample-planner-illustration";
import { TripDetailsSummary } from "@/components/trip-details-summary";
import { AuthForm } from "@/components/auth-form";
import { MotionBoundary } from "@/components/motion-boundary";
import type { Locale, Messages } from "@/lib/locale";
import { getRandomTravelDestination } from "@/lib/travel-destinations";

export async function AuthPage({ mode, configured, locale, messages: t }: { mode: "login" | "register"; configured: boolean; locale: Locale; messages: Messages }) {
  await connection();
  const isRegister = mode === "register";
  const destination = getRandomTravelDestination();

  return (
    <div className="auth-page">
      <AppHeader language={locale} page="auth" />
      <MotionBoundary>
      <main className="auth-layout">
        <div className="auth-panel">
          <h1>{isRegister ? t.registerTitle : t.loginTitle}</h1>
          <p>{isRegister ? t.registerDescription : t.loginDescription}</p>
          <AuthForm configured={configured} messages={t} />
          <Link className="auth-alternate" href={isRegister ? "/login" : "/register"}>{isRegister ? t.alreadyAccount : t.planFirstTrip}</Link>
        </div>
        <SamplePlannerIllustration messages={t} locale={locale} destination={destination} />
        <TripDetailsSummary messages={t} className="auth-feature-summary" />
        <TravelPreview locale={locale} destination={destination} />
      </main>
      </MotionBoundary>
      <footer className="auth-page-note">{t.caption}</footer>
    </div>
  );
}
