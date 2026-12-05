"use client";

import { ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";

type MotionBoundaryProps =
  | { children: ReactNode; mode?: "route"; name?: string }
  | { children: ReactNode; mode: "update"; name: string };

export function MotionBoundary(props: MotionBoundaryProps) {
  if (props.mode === "update") {
    return <MotionUpdateBoundary name={props.name}>{props.children}</MotionUpdateBoundary>;
  }

  return <MotionRouteBoundary name={props.name}>{props.children}</MotionRouteBoundary>;
}

function MotionRouteBoundary({ children, name }: { children: ReactNode; name?: string }) {
  const pathname = usePathname();

  return (
    <ViewTransition
      key={pathname}
      name={name ?? "charntrip-route-content"}
      default="none"
      enter="charntrip-route-enter"
      exit="charntrip-route-exit"
    >
      {children}
    </ViewTransition>
  );
}

function MotionUpdateBoundary({ children, name }: { children: ReactNode; name: string }) {
  return (
    <ViewTransition name={name} default="none" update="charntrip-content-update">
      {children}
    </ViewTransition>
  );
}
