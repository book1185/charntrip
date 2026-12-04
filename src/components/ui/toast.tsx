"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type ToastKind = "success" | "error" | "info";
type ToastItem = { id: number; kind: ToastKind; message: string };
type ToastInput = { kind: ToastKind; message: string };
type ToastContextValue = (toast: ToastInput) => void;

const ToastContext = createContext<ToastContextValue | null>(null);
const TOAST_DURATION = 5000;

export function ToastProvider({ children, thai = false }: { children: ReactNode; thai?: boolean }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setItems(current => current.filter(item => item.id !== id));
  }, []);

  const showToast = useCallback((toast: ToastInput) => {
    const id = ++nextId.current;
    setItems(current => [...current.slice(-2), { ...toast, id }]);
    timers.current.set(id, setTimeout(() => dismiss(id), TOAST_DURATION));
  }, [dismiss]);

  useEffect(() => () => {
    for (const timer of timers.current.values()) clearTimeout(timer);
    timers.current.clear();
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className="app-toast-viewport" role="region" aria-label={thai ? "การแจ้งเตือน" : "Notifications"}>
        {items.map(item => {
          const Icon = item.kind === "success" ? CircleCheck : item.kind === "error" ? CircleAlert : Info;
          return (
            <div key={item.id} className={`app-toast app-toast--${item.kind}`} role={item.kind === "error" ? "alert" : "status"}>
              <Icon aria-hidden="true" size={19} />
              <p>{item.message}</p>
              <Button type="button" variant="ghost" size="icon" className="app-toast-dismiss" aria-label={thai ? "ปิดการแจ้งเตือน" : "Dismiss notification"} onClick={() => dismiss(item.id)}>
                <X aria-hidden="true" size={16} />
              </Button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error("useToast must be used within ToastProvider");
  return toast;
}

export function ToastOnMount({ message, kind = "error", clearParams }: { message?: string | null; kind?: ToastKind; clearParams?: string }) {
  const toast = useToast();
  const lastMessage = useRef("");

  useEffect(() => {
    if (!message) {
      lastMessage.current = "";
      return;
    }
    if (lastMessage.current === `${kind}:${message}`) return;
    lastMessage.current = `${kind}:${message}`;
    toast({ kind, message });

    if (clearParams) {
      const url = new URL(window.location.href);
      for (const key of clearParams.split(",").map(value => value.trim()).filter(Boolean)) url.searchParams.delete(key);
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, [message, kind, clearParams, toast]);

  return null;
}
