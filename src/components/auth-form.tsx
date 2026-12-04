"use client";

import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { Messages } from "@/lib/locale";

type AuthFormProps = { configured: boolean; messages: Messages };

export function AuthForm({ configured, messages: t }: AuthFormProps) {
  const [pending, setPending] = useState(false);
  const toast = useToast();

  function handleGoogleSignIn(event: FormEvent<HTMLFormElement>) {
    if (!configured) {
      event.preventDefault();
      toast({ kind: "error", message: t.googleSetup });
      return;
    }

    setPending(true);
  }

  return (
    <form className="auth-form" action="/auth/google" method="get" onSubmit={handleGoogleSignIn}>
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
