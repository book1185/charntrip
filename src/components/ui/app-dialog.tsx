"use client";

import { useCallback, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogBoundaryContext, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { translate } from "@/lib/messages";

type AppDialogProps = Omit<ComponentProps<typeof DialogContent>, "title"> & {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  placement?: "center" | "editor" | "bottom";
  closeLabel?: string;
  closeDisabled?: boolean;
};

export function AppDialog({ title, description, icon, placement = "center", closeLabel, locale, closeDisabled = false, className, children, ...props }: AppDialogProps) {
  const header = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [dialogBoundary, setDialogBoundary] = useState<HTMLDivElement>();

  const syncViewport = useCallback((element: HTMLDivElement | null) => {
    setDialogBoundary(element ?? undefined);
    const viewport = window.visualViewport;
    if (!element || !viewport) return;
    const update = () => {
      if (Math.abs(viewport.scale - 1) > 0.02) {
        element.style.removeProperty("--dialog-visual-height");
        element.style.removeProperty("--dialog-viewport-top");
        element.removeAttribute("data-short-viewport");
        return;
      }
      element.style.setProperty("--dialog-visual-height", `${viewport.height}px`);
      element.style.setProperty("--dialog-viewport-top", `${viewport.offsetTop}px`);
      element.toggleAttribute("data-short-viewport", viewport.height < 480);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      setDialogBoundary(undefined);
    };
  }, []);

  return (
    <DialogContent
      {...props}
      showCloseButton={false}
      layout="app"
      className={cn("app-dialog", className)}
      data-placement={placement}
      {...(!description && { "aria-describedby": undefined })}
      onOpenAutoFocus={(event) => {
        opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        event.preventDefault();
        header.current?.focus();
      }}
      onCloseAutoFocus={(event) => {
        if (opener.current?.isConnected && opener.current !== document.body) {
          event.preventDefault();
          opener.current.focus({ preventScroll: true });
        }
      }}
      ref={syncViewport}
    >
      <DialogHeader className="app-dialog-heading" ref={header} tabIndex={-1}>
        {icon && <span className="app-dialog-context-icon" aria-hidden="true">{icon}</span>}
        <div className="app-dialog-copy">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </div>
        <DialogClose asChild>
          <Button variant="ghost" size="icon" aria-label={closeLabel ?? translate(locale ?? "en", "confirmDialog", "close")} disabled={closeDisabled}><X aria-hidden="true" /></Button>
        </DialogClose>
      </DialogHeader>
      <DialogBoundaryContext.Provider value={dialogBoundary}>{children}</DialogBoundaryContext.Provider>
    </DialogContent>
  );
}
