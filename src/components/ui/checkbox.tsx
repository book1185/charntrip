"use client";

import type { ComponentProps } from "react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return <CheckboxPrimitive.Root data-slot="checkbox" className={cn("grid size-5 shrink-0 cursor-pointer place-items-center rounded-[6px] border-[1.5px] border-input bg-card text-primary-foreground shadow-[inset_0_1px_1px_rgb(41_42_37_/_0.05)] outline-none transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out hover:border-primary/70 data-[state=unchecked]:hover:bg-secondary/50 focus-visible:ring-4 focus-visible:ring-ring/20 focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-default disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary active:scale-95", className)} {...props}>
    <CheckboxPrimitive.Indicator><Check className="size-[13px]" strokeWidth={3} aria-hidden="true" /></CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>;
}
