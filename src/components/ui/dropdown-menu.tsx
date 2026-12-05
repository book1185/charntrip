"use client";

import { useContext, type ComponentProps } from "react";
import { Ellipsis } from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import { Button } from "@/components/ui/button";
import { DialogBoundaryContext } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const DropdownMenu = Menu.Root;

function DropdownMenuTrigger({ ...props }: ComponentProps<typeof Menu.Trigger>) {
  return <Menu.Trigger data-slot="dropdown-menu-trigger" {...props} />;
}

function OverflowMenuTrigger({ label, className, showLabel = false, ref }: {
  label: string;
  className?: string;
  showLabel?: boolean;
  ref?: ComponentProps<"button">["ref"];
}) {
  return (
    <Menu.Trigger asChild>
      <Button ref={ref} type="button" variant={showLabel ? "outline" : "ghost"} size={showLabel ? "default" : "icon"} className={className} aria-label={label}>
        <Ellipsis aria-hidden="true" />
        {showLabel && label}
      </Button>
    </Menu.Trigger>
  );
}

function DropdownMenuContent({ className, ...props }: ComponentProps<typeof Menu.Content>) {
  const dialogBoundary = useContext(DialogBoundaryContext);
  return <Menu.Portal>
    <Menu.Content sideOffset={6} collisionBoundary={dialogBoundary} collisionPadding={12} align="end" sticky="always" hideWhenDetached
      data-slot="dropdown-menu-content"
      className={cn("z-[70] max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-[min(11rem,var(--radix-dropdown-menu-content-available-width))] max-w-[var(--radix-dropdown-menu-content-available-width)] overflow-y-auto overscroll-contain rounded-lg border bg-popover p-1 text-popover-foreground shadow-md", className)}
      {...props} />
  </Menu.Portal>;
}

function DropdownMenuItem({ className, ...props }: ComponentProps<typeof Menu.Item>) {
  return <Menu.Item data-slot="dropdown-menu-item" className={cn("flex min-h-[var(--target)] cursor-pointer select-none items-center gap-2.5 rounded-md px-3 py-2 text-sm outline-none [overflow-wrap:anywhere] data-[highlighted]:bg-secondary data-[disabled]:cursor-default data-[disabled]:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0", className)} {...props} />;
}

function DropdownMenuSeparator() {
  return <Menu.Separator className="my-1 border-t border-border" />;
}

export { DropdownMenu, DropdownMenuTrigger, OverflowMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator };
