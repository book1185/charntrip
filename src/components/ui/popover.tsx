"use client";

import { useContext, type ComponentProps } from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { DialogBoundaryContext } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;
const PopoverClose = PopoverPrimitive.Close;

function PopoverContent({ className, ...props }: ComponentProps<typeof PopoverPrimitive.Content>) {
  const dialogBoundary = useContext(DialogBoundaryContext);
  return <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      data-slot="popover-content"
      className={cn("max-h-[var(--radix-popover-content-available-height)] max-w-[var(--radix-popover-content-available-width)] overflow-y-auto overscroll-contain", className)}
      sideOffset={8}
      collisionBoundary={dialogBoundary}
      collisionPadding={12}
      sticky="always"
      hideWhenDetached
      {...props}
    />
  </PopoverPrimitive.Portal>;
}

export { Popover, PopoverTrigger, PopoverContent, PopoverClose };
