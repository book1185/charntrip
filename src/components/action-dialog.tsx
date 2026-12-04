"use client";

import { translate } from "@/lib/messages";
import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { AppDialog } from "@/components/ui/app-dialog";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>{pending ? pendingLabel : label}</Button>;
}

export function ActionDialog({ trigger, title, description, submit, action, successMessage, initialOpen = false, locale = "en", children }: {
  trigger: ReactNode;
  title: string;
  description?: string;
  submit?: string;
  action: (formData: FormData) => Promise<void>;
  successMessage?: string;
  initialOpen?: boolean;
  locale?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  const toast = useToast();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <AppDialog title={title} description={description} closeLabel={translate(locale === "th", "actionDialog", "close")}>
        <form className="dialog-form" action={async (formData) => {
          await action(formData);
          if (successMessage) toast({ kind: "success", message: successMessage });
          setOpen(false);
        }}>
          <div className="app-dialog-body">{children}</div>
          <div className="app-dialog-footer">
            <DialogClose asChild><Button variant="outline" type="button">{translate(locale === "th", "actionDialog", "cancel")}</Button></DialogClose>
            {submit && <SubmitButton label={submit} pendingLabel={translate(locale === "th", "actionDialog", "saving")} />}
          </div>
        </form>
      </AppDialog>
    </Dialog>
  );
}
