"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { currencyMatches, currencyName, supportedCurrencies } from "@/lib/currency";

const commonCurrencies = ["THB", "JPY", "USD", "EUR", "GBP", "SGD", "KRW", "CNY", "TWD", "VND", "HKD", "AUD"];
const supportedCodes = new Set(supportedCurrencies);

export function CurrencyPicker({
  id, name = "currency", defaultValue, locale, preferred = [], compact = false, disabled, onChange,
  ...aria
}: {
  id?: string;
  name?: string;
  defaultValue: string;
  locale: string;
  preferred?: string[];
  compact?: boolean;
  disabled?: boolean;
  onChange?: (code: string) => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const listId = useId();
  const th = locale.startsWith("th");
  const searchLabel = th ? "ค้นหาสกุลเงิน" : "Search currencies";
  const options = open ? [...new Set([value, ...preferred, ...commonCurrencies, ...supportedCurrencies])]
    .filter((code) => (code === defaultValue || supportedCodes.has(code)) && currencyMatches(code, query)) : [];

  function select(code: string) {
    setValue(code);
    setOpen(false);
    onChange?.(code);
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !options.length) return;
    if (event.key === "Enter" && (active >= 0 || options.length === 1)) {
      event.preventDefault();
      select(options[Math.max(active, 0)]);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = event.key === "ArrowDown"
        ? Math.min(active + 1, options.length - 1)
        : active <= 0 ? options.length - 1 : active - 1;
      setActive(next);
      document.getElementById(`${listId}-${options[next]}`)?.scrollIntoView({ block: "nearest" });
    }
  }

  return <>
    <input type="hidden" name={name} value={value} disabled={disabled} />
    <Popover open={open} onOpenChange={(next) => {
      setQuery("");
      setActive(-1);
      setOpen(next);
    }}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" className="currency-trigger" disabled={disabled} {...aria}>
          <span><strong>{value}</strong>{!compact && currencyName(value, locale) !== value && <span>{currencyName(value, locale)}</span>}</span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="currency-popover" data-compact={compact || undefined} align={compact ? "end" : "start"} aria-label={searchLabel}>
        <Input
          type="search"
          role="combobox"
          aria-label={searchLabel}
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${options[active]}` : undefined}
          placeholder={th ? "เช่น บาท, เยน หรือ USD" : "Baht, yen or USD"}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setActive(-1); }}
          onKeyDown={handleKeys}
        />
        <div id={listId} className="currency-options" role="listbox" aria-label={th ? "สกุลเงิน" : "Currencies"}>
          {options.map((code, index) => (
            <button key={code} id={`${listId}-${code}`} type="button" role="option" tabIndex={-1}
              aria-selected={code === value} data-active={index === active || undefined} onClick={() => select(code)}>
              <strong>{code}</strong><span>{currencyName(code, locale)}</span>
              {code === value && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </div>
        {!options.length && <p className="currency-empty" role="status">{th ? "ไม่พบสกุลเงิน ลองค้นด้วยชื่อหรือรหัส" : "No currencies found. Try another name or code."}</p>}
      </PopoverContent>
    </Popover>
  </>;
}
