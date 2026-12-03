"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { validTimeZone } from "@/lib/stop-timing";

const timeZones = ["UTC", ...Intl.supportedValuesOf("timeZone")];
const searchKey = (value: string) => value.toLowerCase().replace(/[\s_]/g, "");

export function TimeZoneField({ id, name, defaultValue = "", disabled, ...aria }: {
  id?: string;
  name: string;
  defaultValue?: string;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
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
          <span>{value || "Unspecified"}</span><ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="time-zone-popover" align="start">
        <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search time zones" placeholder="Search by city or time zone" />
        <div className="time-zone-options">
          {!search && <Button type="button" variant="ghost" onClick={() => select("")} aria-pressed={!value}>Unspecified</Button>}
          {matches.map((zone) => <Button key={zone} type="button" variant="ghost" aria-pressed={zone === value} onClick={() => select(zone)}>{zone.replaceAll("_", " ")}</Button>)}
          {!matches.length && <p className="field-hint" role="status">No time zone matches. Try a nearby city or a zone such as Asia/Bangkok.</p>}
        </div>
      </PopoverContent>
    </Popover>
  </>;
}
