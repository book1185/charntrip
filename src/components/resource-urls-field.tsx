"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { translate } from "@/lib/messages";
import { decodeResourceLabel, encodeResourceLabel, inferResourceUrlKind, isPhotoResourceUrl, MAX_PHOTO_URLS, resourceUrlHasFileExtension, type ResourceUrlKind } from "@/lib/resource-urls";
import type { LinkRecord } from "@/app/trips/[tripId]/types";

type UrlRow = { id: number; url: string; label: string; kind: ResourceUrlKind };

const MAX_RESOURCE_URLS = 15;

function initialRows(defaultValue: LinkRecord[], legacyImageUrl: string) {
  const rows: UrlRow[] = [];
  let nextId = 1;

  if (legacyImageUrl.trim()) {
    const inferred = inferResourceUrlKind(legacyImageUrl);
    rows.push({
      id: nextId++,
      url: legacyImageUrl,
      label: "",
      kind: inferred === "auto" && !resourceUrlHasFileExtension(legacyImageUrl) ? "photo" : inferred,
    });
  }

  for (const link of defaultValue) {
    const decoded = decodeResourceLabel(link.label);
    rows.push({
      id: nextId++,
      url: link.url,
      label: decoded.label,
      kind: decoded.kind,
    });
  }

  return rows.length ? rows : [{ id: nextId, url: "", label: "", kind: "auto" as const }];
}

function serializeRows(rows: UrlRow[]) {
  return rows.map(({ url, label, kind }) => {
    const cleanUrl = url.trim();
    if (!cleanUrl) return "";
    const cleanLabel = encodeResourceLabel(kind, label);
    return cleanLabel ? `${cleanLabel} | ${cleanUrl}` : cleanUrl;
  }).filter(Boolean).join("\n");
}

export function ResourceUrlsField({
  locale = "en",
  name = "links",
  defaultValue,
  legacyImageUrl = "",
  disabled = false,
}: {
  locale?: string;
  name?: string;
  defaultValue: LinkRecord[];
  legacyImageUrl?: string;
  disabled?: boolean;
}) {
  const thai = locale === "th";
  const [rows, setRows] = useState(() => initialRows(defaultValue, legacyImageUrl));
  const [photoLimitReached, setPhotoLimitReached] = useState(false);
  const hasCapacity = rows.length < MAX_RESOURCE_URLS;
  const photoCount = rows.filter((row) => isPhotoResourceUrl(encodeResourceLabel(row.kind, row.label), row.url)).length;
  const resourceKindLabels: Record<ResourceUrlKind, string> = {
    auto: translate(thai, "plannerEditor", "automatic"),
    photo: translate(thai, "fileAttachmentsField", "photo"),
    pdf: "PDF",
    link: translate(thai, "plannerEditor", "webLink"),
  };

  function updateRow(id: number, update: Partial<Pick<UrlRow, "url" | "kind">>) {
    const row = rows.find((candidate) => candidate.id === id);
    if (!row) return;
    const next = { ...row, ...update };
    const wasPhoto = isPhotoResourceUrl(encodeResourceLabel(row.kind, row.label), row.url);
    const becomesPhoto = isPhotoResourceUrl(encodeResourceLabel(next.kind, next.label), next.url);
    if (!wasPhoto && becomesPhoto && photoCount >= MAX_PHOTO_URLS) {
      setPhotoLimitReached(true);
      return;
    }
    setPhotoLimitReached(false);
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...update } : row));
  }

  function addRow() {
    setRows((current) => current.length >= MAX_RESOURCE_URLS ? current : [
      ...current,
      { id: Math.max(0, ...current.map(({ id }) => id)) + 1, url: "", label: "", kind: "auto" },
    ]);
  }

  function removeRow(id: number) {
    setPhotoLimitReached(false);
    setRows((current) => current.length === 1
      ? current.map((row) => row.id === id ? { ...row, url: "", label: "", kind: "auto" } : row)
      : current.filter((row) => row.id !== id));
  }

  return <div className="resource-urls-field">
    {rows.map((row, index) => {
      const inferred = row.kind === "auto" ? inferResourceUrlKind(row.url) : row.kind;
      return <div className="resource-url-row" key={row.id}>
        <Input
          type="text"
          inputMode="url"
          maxLength={1000}
          aria-label={translate(thai, "plannerEditor", "urlNumber", { number: index + 1 })}
          value={row.url}
          onChange={(event) => updateRow(row.id, { url: event.currentTarget.value })}
          placeholder={translate(thai, "plannerEditor", "pasteAUrl")}
          disabled={disabled}
        />
        <div className="resource-url-actions">
          <Select value={row.kind} onValueChange={(kind) => updateRow(row.id, { kind: kind as ResourceUrlKind })} disabled={disabled}>
            <SelectTrigger aria-label={translate(thai, "plannerEditor", "urlTypeNumber", { number: index + 1 })}>
              <SelectValue>{resourceKindLabels[inferred]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">{translate(thai, "plannerEditor", "automatic")}</SelectItem>
              <SelectItem value="photo" disabled={photoCount >= MAX_PHOTO_URLS && !isPhotoResourceUrl(encodeResourceLabel(row.kind, row.label), row.url)}>{translate(thai, "fileAttachmentsField", "photo")}</SelectItem>
              <SelectItem value="pdf">PDF</SelectItem>
              <SelectItem value="link">{translate(thai, "plannerEditor", "webLink")}</SelectItem>
            </SelectContent>
          </Select>
          <Button type="button" variant="ghost" size="icon" aria-label={translate(thai, "plannerEditor", "removeUrlNumber", { number: index + 1 })} disabled={disabled} onClick={() => removeRow(row.id)}>
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>;
    })}
    <div className="resource-urls-footer">
      <Button type="button" variant="outline" size="sm" disabled={disabled || !hasCapacity} onClick={addRow}>
        <Plus aria-hidden="true" />{translate(thai, "plannerEditor", "addUrl")}
      </Button>
      <span>{translate(thai, "plannerEditor", "photosPdfsAndLinksAreSupported")}</span>
      {photoLimitReached && <span className="field-error" role="alert">{translate(thai, "plannerEditor", "maximumImageUrlCountReached")}</span>}
    </div>
    <input type="hidden" name={name} value={serializeRows(rows)} disabled={disabled} />
  </div>;
}
