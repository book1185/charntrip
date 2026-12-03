"use client";

import { translate } from "@/lib/messages";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { validTimeZone } from "@/lib/stop-timing";

const timeZones = ["UTC", ...Intl.supportedValuesOf("timeZone")];
const searchKey = (value: string) => value.toLowerCase().replace(/[\s_]/g, "");

export function TimeZoneField({ id, name, defaultValue = "", disabled, locale = "en", ...aria }: {
  id?: string;
  name: string;
  defaultValue?: string;
  disabled?: boolean;
  locale?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const thai = locale === "th";
  const search = searchKey(query);
  const matches = timeZones.filter((zone) => searchKey(zone).includes(search)).slice(0, 12);
  if (search && !matches.some((zone) => zone.toLowerCase() === query.trim().toLowerCase()) && validTimeZone(query.trim())) {
    matches.unshift(query.trim());
  }

  function select(zone: string) {
    setValue(zone);
    setOpen(false);
  }

  return <>
    <input type="hidden" name={name} value={value} />
    <Popover open={open} onOpenChange={(next) => {
      if (next) setQuery("");
      setOpen(next);
    }}>
      <PopoverTrigger asChild>
        <Button id={id} variant="outline" type="button" className="time-zone-trigger" disabled={disabled} {...aria}>
          <span>{value || (translate(thai, "timeZoneField", "unspecified"))}</span><ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="time-zone-popover" align="start">
        <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={translate(thai, "timeZoneField", "searchTimeZones")} placeholder={translate(thai, "timeZoneField", "searchByCityOrTimeZone")} />
        <div className="time-zone-options">
          {!search && <Button type="button" variant="ghost" onClick={() => select("")} aria-pressed={!value}>{translate(thai, "timeZoneField", "unspecified")}</Button>}
          {matches.map((zone) => <Button key={zone} type="button" variant="ghost" aria-pressed={zone === value} onClick={() => select(zone)}>{zone.replaceAll("_", " ")}</Button>)}
          {!matches.length && <p className="field-hint" role="status">{translate(thai, "timeZoneField", "noTimeZoneMatchesTryANearbyCityOrAZoneSuchAsAsiaBangkok")}</p>}
        </div>
      </PopoverContent>
    </Popover>
  </>;
}
