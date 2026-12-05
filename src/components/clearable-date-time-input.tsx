"use client";

import { useState, type InputHTMLAttributes } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { translate } from "@/lib/messages";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "onChange"> & {
  type: "date" | "time";
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  locale: string;
};

export function ClearableDateTimeInput({ type, value, defaultValue, onValueChange, locale, ...props }: Props) {
  const [draft, setDraft] = useState(value ?? defaultValue ?? "");
  const currentValue = value ?? draft;
  const clearLabel = translate(locale === "th", "plannerEditor", type === "time" ? "clearTime" : "clearDate");

  return <div className="clearable-field-control">
    <Input {...props} type={type} value={currentValue} onChange={(event) => {
      if (value === undefined) setDraft(event.target.value);
      onValueChange?.(event.target.value);
    }} />
    {currentValue && !props.disabled && <Button type="button" variant="ghost" size="icon" className="clearable-field-button" aria-label={clearLabel} title={clearLabel} onClick={() => {
      if (value === undefined) setDraft("");
      onValueChange?.("");
    }}><X aria-hidden="true" /></Button>}
  </div>;
}
