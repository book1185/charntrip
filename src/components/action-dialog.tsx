"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { AppDialog } from "@/components/ui/app-dialog";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending}>{pending ? "Saving…" : label}</Button>;
}

export function ActionDialog({ trigger, title, description, submit, action, initialOpen = false, children }: {
  trigger: ReactNode;
  title: string;
  description?: string;
  submit?: string;
  action: (formData: FormData) => Promise<void>;
  initialOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <AppDialog title={title} description={description}>
        <form className="dialog-form" action={async (formData) => {
          await action(formData);
          setOpen(false);
        }}>
          <div className="app-dialog-body">{children}</div>
          <div className="app-dialog-footer">
            <DialogClose asChild><Button variant="outline" type="button">Cancel</Button></DialogClose>
            {submit && <SubmitButton label={submit} />}
          </div>
        </form>
      </AppDialog>
    </Dialog>
  );
}
