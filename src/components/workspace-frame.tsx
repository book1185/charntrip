"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { RouteContentTransition } from "@/components/route-content-transition";

export function WorkspaceFrame({ header, children }: { header: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/trips/")) return children;

  return <div className="workspace-page">{header}<RouteContentTransition>{children}</RouteContentTransition></div>;
}
