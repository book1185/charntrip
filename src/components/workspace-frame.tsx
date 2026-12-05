"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { MotionBoundary } from "@/components/motion-boundary";

export function WorkspaceFrame({ header, children }: { header: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/trips/")) return children;

  return <div className="workspace-page">{header}<MotionBoundary>{children}</MotionBoundary></div>;
}
