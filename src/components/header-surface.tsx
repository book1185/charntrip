"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function HeaderSurface({ page, children }: { page: string; children: ReactNode }) {
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = header.current;
    if (!element) return;

    const updateDepth = () => {
      element.toggleAttribute("data-scrolled", window.scrollY > 12);
    };

    updateDepth();
    window.addEventListener("scroll", updateDepth, { passive: true });
    return () => window.removeEventListener("scroll", updateDepth);
  }, []);

  return <header ref={header} className="app-header" data-page={page}>{children}</header>;
}
