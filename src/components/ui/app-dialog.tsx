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
    if (!element) return;
    const viewport = window.visualViewport;
    let frame = 0;
    let revealFocusedField = false;

    const update = (reveal: boolean) => {
      if (viewport && Math.abs(viewport.scale - 1) > 0.02) {
        element.style.removeProperty("--dialog-visual-height");
        element.style.removeProperty("--dialog-viewport-top");
        element.removeAttribute("data-short-viewport");
        return;
      }
      const height = viewport?.height ?? window.innerHeight;
      element.style.setProperty("--dialog-visual-height", `${height}px`);
      element.style.setProperty("--dialog-viewport-top", `${Math.max(0, viewport?.offsetTop ?? 0)}px`);
      element.toggleAttribute("data-short-viewport", height < 480);

      const field = document.activeElement;
      if (!reveal || !(field instanceof HTMLElement) || !element.contains(field)) return;
      const body = field.closest<HTMLElement>(".app-dialog-body");
      if (!body) return;
      const bounds = body.getBoundingClientRect();
      const control = field.getBoundingClientRect();
      if (control.height + 16 > bounds.height) return;

      // Move only the form body, and only as far as the focused control needs.
      if (control.bottom > bounds.bottom - 8) body.scrollTop += control.bottom - bounds.bottom + 8;
      else if (control.top < bounds.top + 8) body.scrollTop += control.top - bounds.top - 8;
    };
    const schedule = (reveal: boolean) => {
      revealFocusedField ||= reveal;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        update(revealFocusedField);
        revealFocusedField = false;
      });
    };
    const onResize = () => schedule(true);
    const onScroll = () => schedule(false);
    const onFocusIn = () => {
      if (element.hasAttribute("data-short-viewport") || (viewport && viewport.height < window.innerHeight - 100)) {
        schedule(true);
      }
    };
    update(false);
    element.addEventListener("focusin", onFocusIn);
    (viewport ?? window).addEventListener("resize", onResize);
    viewport?.addEventListener("scroll", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("focusin", onFocusIn);
      (viewport ?? window).removeEventListener("resize", onResize);
      viewport?.removeEventListener("scroll", onScroll);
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
        header.current?.focus({ preventScroll: true });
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
