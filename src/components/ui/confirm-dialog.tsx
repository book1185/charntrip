"use client";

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

export function ConfirmDialog({ confirmation, onClose }: { confirmation: Confirmation | null; onClose: () => void }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  function close() {
    if (pending) return;
    setFailed(false);
    onClose();
  }

  return (
    <Dialog open={confirmation !== null} onOpenChange={(open) => { if (!open) close(); }}>
      <AppDialog role="alertdialog" title={confirmation?.title} description={confirmation?.description} icon={<TriangleAlert />}>
        {failed && <p className="app-dialog-body text-destructive" role="alert">The change could not be saved. Try again.</p>}
        <div className="app-dialog-footer">
          <DialogClose asChild><Button type="button" variant="outline" disabled={pending}>Go back</Button></DialogClose>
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
          }}>{pending ? "Saving…" : confirmation?.actionLabel}</Button>
        </div>
      </AppDialog>
    </Dialog>
  );
}
