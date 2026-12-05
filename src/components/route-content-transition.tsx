"use client";

import { ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";

export function RouteContentTransition({ children, name = "route-content" }: {
  children: ReactNode;
  name?: string;
}) {
  const pathname = usePathname();

  return (
    <ViewTransition
      key={pathname}
      name={name}
      default="none"
      enter="route-content-enter"
      exit="route-content-exit"
    >
      {children}
    </ViewTransition>
  );
}
