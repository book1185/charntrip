"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { DialogBoundaryContext } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

function Select(props: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root {...props} />;
}

const SelectValue = SelectPrimitive.Value;

function SelectGroup(props: React.ComponentProps<typeof SelectPrimitive.Group>) {
  return <SelectPrimitive.Group {...props} />;
}

function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      className={cn("px-2 py-1.5 text-xs font-medium text-muted-foreground", className)}
      {...props}
    />
  );
}

function SelectTrigger({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "inline-flex h-[var(--target)] w-full min-w-0 max-w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-start text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm [&>span]:min-w-0 [&>span]:truncate",
        "disabled:h-auto disabled:min-h-[var(--target)] disabled:cursor-default disabled:py-2 disabled:opacity-50 disabled:[&>span]:whitespace-normal disabled:[&>span]:[overflow-wrap:anywhere]",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild><ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /></SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({ className, children, fitContent = false, ...props }: React.ComponentProps<typeof SelectPrimitive.Content> & {
  fitContent?: boolean;
}) {
  const dialogBoundary = React.useContext(DialogBoundaryContext);
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        position="popper"
        sideOffset={6}
        collisionBoundary={dialogBoundary}
        collisionPadding={12}
        sticky="always"
        hideWhenDetached
        className={cn(
          "z-[70] max-w-[var(--radix-select-content-available-width)] max-h-[var(--radix-select-content-available-height)] overflow-hidden rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg",
          fitContent ? "w-max min-w-[min(var(--radix-select-trigger-width),var(--radix-select-content-available-width))]" : "w-[var(--radix-select-trigger-width)]",
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className="min-h-0 overscroll-contain">{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn("relative flex min-h-[var(--target)] cursor-pointer select-none items-center rounded-lg py-2 pl-8 pr-3 text-sm outline-none [overflow-wrap:anywhere] [&>[data-slot=select-item-text]]:min-w-0 focus:bg-secondary focus:text-secondary-foreground data-[highlighted]:bg-secondary data-[highlighted]:text-secondary-foreground data-[state=checked]:bg-secondary data-[state=checked]:text-secondary-foreground data-[disabled]:cursor-default data-[disabled]:pointer-events-none data-[disabled]:opacity-50", className)}
      {...props}
    >
      <span className="absolute left-2 flex size-4 items-center justify-center">
        <SelectPrimitive.ItemIndicator><Check aria-hidden="true" className="size-4" /></SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText data-slot="select-item-text">{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

export { Select, SelectTrigger, SelectContent, SelectItem, SelectValue, SelectGroup, SelectLabel };
