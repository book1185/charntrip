"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Map, UsersRound } from "lucide-react";
import type { UserRole } from "@/generated/prisma/enums";
import { PopoverClose } from "@/components/ui/popover";

type WorkspaceLinksProps = {
  ariaLabel: string;
  tripsLabel: string;
  usersLabel: string;
  role: UserRole;
  inMenu?: boolean;
};

export function WorkspaceLinks({ ariaLabel, tripsLabel, usersLabel, role, inMenu = false }: WorkspaceLinksProps) {
  const pathname = usePathname();
  const tripsCurrent = pathname === "/trips" ? "page" as const : pathname.startsWith("/trips/") ? "location" as const : undefined;
  const usersCurrent = pathname === "/system/users" ? "page" as const : undefined;
  const links = [
    { href: "/trips", label: tripsLabel, icon: Map, current: tripsCurrent },
  ];
  const destinations = role === "SUPERADMIN" || role === "ADMIN"
    ? [...links, { href: "/system/users", label: usersLabel, icon: UsersRound, current: usersCurrent }]
    : links;

  return (
    <nav className={inMenu ? "account-navigation" : "workspace-navigation"} aria-label={ariaLabel}>
      {destinations.map(({ href, label, icon: Icon, current }) => {
        const link = <Link key={href} className="navigation-link" href={href} aria-current={current}><Icon size={16} aria-hidden="true" />{label}</Link>;
        return inMenu ? <PopoverClose key={href} asChild>{link}</PopoverClose> : link;
      })}
    </nav>
  );
}
