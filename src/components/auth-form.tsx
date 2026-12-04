"use client";

import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/locale";

type AuthFormProps = { configured: boolean; messages: Messages };

export function AuthForm({ configured, messages: t }: AuthFormProps) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  function handleGoogleSignIn(event: FormEvent<HTMLFormElement>) {
    setMessage("");

    if (!configured) {
      event.preventDefault();
      setMessage(t.googleSetup);
      return;
    }

    setPending(true);
  }

  return (
    <form className="auth-form" action="/auth/google" method="get" onSubmit={handleGoogleSignIn}>
      {message && (
        <p aria-live="polite" className="auth-message" role="status">
          {message}
        </p>
      )}
      <Button
        className="auth-submit google-auth-button"
        disabled={pending}
        type="submit"
      >
        {pending ? t.googlePending : t.googleContinue}
        <ArrowRight aria-hidden="true" />
      </Button>
    </form>
  );
}
