"use client";

import { translate } from "@/lib/messages";
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppDialog } from "@/components/ui/app-dialog";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

export type Confirmation = {
  title: string;
  description: string;
  actionLabel: string;
  run: () => Promise<{ ok: boolean; errorMessage?: string }>;
  successMessage?: string;
};

export function ConfirmDialog({ confirmation, onClose, locale = "en" }: { confirmation: Confirmation | null; onClose: () => void; locale?: string }) {
  const [pending, setPending] = useState(false);
  const toast = useToast();
  function close() {
    if (pending) return;
    onClose();
  }

  return (
    <Dialog open={confirmation !== null} onOpenChange={(open) => { if (!open) close(); }}>
      <AppDialog role="alertdialog" title={confirmation?.title} description={confirmation?.description} icon={<TriangleAlert />} closeLabel={translate(locale === "th", "confirmDialog", "close")}>
        <div className="app-dialog-footer">
          <DialogClose asChild><Button type="button" variant="outline" disabled={pending}>{translate(locale === "th", "confirmDialog", "goBack")}</Button></DialogClose>
          <Button type="button" variant="destructive" disabled={pending} onClick={async () => {
            if (!confirmation) return;
            setPending(true);
            try {
              const result = await confirmation.run();
              if (!result.ok) {
                toast({ kind: "error", message: result.errorMessage ?? translate(locale === "th", "confirmDialog", "theChangeCouldNotBeSavedTryAgain") });
                return;
              }
              if (confirmation.successMessage) toast({ kind: "success", message: confirmation.successMessage });
              onClose();
            } catch {
              toast({ kind: "error", message: translate(locale === "th", "confirmDialog", "theChangeCouldNotBeSavedTryAgain") });
            } finally {
              setPending(false);
            }
          }}>{pending ? (translate(locale === "th", "confirmDialog", "saving")) : confirmation?.actionLabel}</Button>
        </div>
      </AppDialog>
    </Dialog>
  );
}
