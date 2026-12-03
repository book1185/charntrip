"use client";

import { translate } from "@/lib/messages";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppDialog } from "@/components/ui/app-dialog";
import { Dialog, DialogClose } from "@/components/ui/dialog";

export type Confirmation = {
  title: string;
  description: string;
  actionLabel: string;
  run: () => Promise<void>;
};

export function ConfirmDialog({ confirmation, onClose, locale = "en" }: { confirmation: Confirmation | null; onClose: () => void; locale?: string }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  function close() {
    if (pending) return;
    setFailed(false);
    onClose();
  }

  return (
    <Dialog open={confirmation !== null} onOpenChange={(open) => { if (!open) close(); }}>
      <AppDialog role="alertdialog" title={confirmation?.title} description={confirmation?.description} icon={<TriangleAlert />} closeLabel={translate(locale === "th", "confirmDialog", "close")}>
        {failed && <p className="app-dialog-body text-destructive" role="alert">{translate(locale === "th", "confirmDialog", "theChangeCouldNotBeSavedTryAgain")}</p>}
        <div className="app-dialog-footer">
          <DialogClose asChild><Button type="button" variant="outline" disabled={pending}>{translate(locale === "th", "confirmDialog", "goBack")}</Button></DialogClose>
          <Button type="button" variant="destructive" disabled={pending} onClick={async () => {
            if (!confirmation) return;
            setPending(true);
            setFailed(false);
            try {
              await confirmation.run();
              onClose();
            } catch {
              setFailed(true);
            } finally {
              setPending(false);
            }
          }}>{pending ? (translate(locale === "th", "confirmDialog", "saving")) : confirmation?.actionLabel}</Button>
        </div>
      </AppDialog>
    </Dialog>
  );
}
