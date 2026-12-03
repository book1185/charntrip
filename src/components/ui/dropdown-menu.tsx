"use client";

import type { ComponentProps } from "react";
import { DropdownMenu as Menu } from "radix-ui";
import { cn } from "@/lib/utils";

const DropdownMenu = Menu.Root;
const DropdownMenuTrigger = Menu.Trigger;

function DropdownMenuContent({ className, ...props }: ComponentProps<typeof Menu.Content>) {
  return <Menu.Portal>
    <Menu.Content sideOffset={6} collisionPadding={12} align="end"
      className={cn("z-[70] max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-44 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md", className)}
      {...props} />
  </Menu.Portal>;
}

function DropdownMenuItem({ className, ...props }: ComponentProps<typeof Menu.Item>) {
  return <Menu.Item className={cn("flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-md px-3 text-sm outline-none data-[highlighted]:bg-secondary data-[highlighted]:text-secondary-foreground data-[disabled]:cursor-default data-[disabled]:opacity-40 [&_svg]:size-4", className)} {...props} />;
}

function DropdownMenuSeparator() {
  return <Menu.Separator className="my-1 border-t border-border" />;
}

export { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator };
