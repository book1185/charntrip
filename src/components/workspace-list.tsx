"use client";

import { useRef, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Entry = { id: string; terms: string[]; content: ReactNode };

export function WorkspaceList({ entries, className, locale, searchLabel, clearLabel, emptyLabel }: {
  entries: Entry[];
  className: string;
  locale: string;
  searchLabel: string;
  clearLabel: string;
  emptyLabel: string;
}) {
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const showSearch = entries.length > 1;
  const tracksTripFocus = className.split(/\s+/).includes("trip-list");
  const normalize = (value: string) => value.normalize("NFC").toLocaleLowerCase(locale);
  const words = showSearch ? normalize(query).trim().split(/\s+/).filter(Boolean) : [];
  const results = entries.map((entry) => {
    const terms = entry.terms.map(normalize);
    return { ...entry, matches: words.every((word) => terms.some((term) => term.includes(word))) };
  });

  return (
    <>
      {showSearch && <div className="workspace-search">
        <Search className="workspace-search-icon" size={18} aria-hidden="true" />
        <Input ref={search} value={query} onChange={(event) => setQuery(event.target.value)} inputMode="search"
          aria-label={searchLabel} placeholder={searchLabel} autoComplete="off" />
        {query && <Button type="button" variant="ghost" size="icon" aria-label={clearLabel} onClick={() => {
          setQuery("");
          search.current?.focus();
        }}><X aria-hidden="true" /></Button>}
      </div>}
      <div className={className}
        onPointerDownCapture={tracksTripFocus ? (event) => { event.currentTarget.dataset.inputModality = "pointer"; } : undefined}
        onKeyDownCapture={tracksTripFocus ? (event) => {
          if (["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " "].includes(event.key)) {
            event.currentTarget.dataset.inputModality = "keyboard";
          }
        } : undefined}>
        {results.map(({ id, content, matches }) => <div key={id} className="workspace-list-entry" hidden={!matches}>{content}</div>)}
      </div>
      <div role="status">{!results.some(({ matches }) => matches) && words.length > 0 && <p className="workspace-search-empty">{emptyLabel}</p>}</div>
    </>
  );
}
