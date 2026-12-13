"use client";

import { translate } from "@/lib/messages";
import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Download, ExternalLink, File, FileSpreadsheet, FileText, FileType, FolderArchive, Image as ImageIcon, LoaderCircle, Paperclip, Plus, Presentation, Trash2 } from "lucide-react";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { isTripImageType, MAX_TRIP_FILE_BYTES, tripFileContentType, TRIP_FILE_ACCEPT, TRIP_FILE_TYPES, TRIP_IMAGE_TYPES } from "@/lib/trip-file-types";
import { decodeResourceLabel, inferResourceUrlKind, resourceDisplayLabel, resourceUrlHasFileExtension, type ResourceUrlKind } from "@/lib/resource-urls";
import type { AttachmentRecord, LinkRecord } from "@/app/trips/[tripId]/types";

type DraftAttachment = AttachmentRecord & { staged?: boolean; previewUrl?: string };
type UploadTicket = { fileName: string; fileUrl: string; uploadUrl: string; contentType: string; sizeBytes: number; error?: string };

type Props = {
  tripId: string;
  name?: string;
  locale?: string;
  defaultValue: AttachmentRecord[];
  disabled?: boolean;
  onUploadingChange?: (busy: boolean) => void;
};

function formatBytes(size: number) {
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(size >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

function attachmentFormat(type: string) {
  return TRIP_FILE_TYPES[type as keyof typeof TRIP_FILE_TYPES]?.toUpperCase() ?? "FILE";
}

function canPreviewPhoto(contentType: string) {
  return Object.hasOwn(TRIP_IMAGE_TYPES, contentType);
}

const fileIcons = {
  pdf: FileType,
  document: FileText,
  spreadsheet: FileSpreadsheet,
  presentation: Presentation,
  calendar: CalendarDays,
  archive: FolderArchive,
  image: ImageIcon,
  file: File,
};

function fileKind(type: string): keyof typeof fileIcons {
  if (isTripImageType(type)) return "image";
  switch (attachmentFormat(type)) {
    case "PDF": return "pdf";
    case "DOC": case "DOCX": case "TXT": return "document";
    case "XLS": case "XLSX": case "CSV": return "spreadsheet";
    case "PPT": case "PPTX": return "presentation";
    case "ICS": return "calendar";
    case "ZIP": return "archive";
    default: return "file";
  }
}

function FileArtwork({ contentType, className }: { contentType: string; className: string }) {
  const kind = fileKind(contentType);
  const Icon = fileIcons[kind];
  return <span className={className} data-file-kind={kind}><Icon size={18} aria-hidden="true" /></span>;
}

function initialAttachmentName(name: string, fallback: string) {
  const trimmed = name.trim();
  if (trimmed.length <= 180) return trimmed || fallback;
  const extensionStart = trimmed.lastIndexOf(".");
  const extension = extensionStart > 0 && trimmed.length - extensionStart <= 12 ? trimmed.slice(extensionStart) : "";
  return extension ? `${trimmed.slice(0, 180 - extension.length)}${extension}` : trimmed.slice(0, 180);
}

function uniqueAttachmentName(name: string, usedNames: Set<string>, fallback: string) {
  const label = initialAttachmentName(name, fallback);
  if (!usedNames.has(label.toLowerCase())) return label;

  const extensionStart = label.lastIndexOf(".");
  const extension = extensionStart > 0 && label.length - extensionStart <= 12 ? label.slice(extensionStart) : "";
  const base = extension ? label.slice(0, extensionStart) : label;
  for (let number = 2; ; number += 1) {
    const suffix = ` (${number})`;
    const candidate = `${base.slice(0, Math.max(1, 180 - suffix.length - extension.length))}${suffix}${extension}`;
    if (!usedNames.has(candidate.toLowerCase())) return candidate;
  }
}

function PrivateAttachmentImage({ src, onError, loading = "lazy" }: { src: string; onError: () => void; loading?: "eager" | "lazy" }) {
  // This endpoint is private and authenticated, and staged previews use blob URLs.
  function handleImage(image: HTMLImageElement | null) {
    // The image may have already failed by the time React attaches the event handler.
    if (image?.currentSrc && image.complete && !image.naturalWidth) onError();
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={handleImage} src={src} alt="" loading={loading} onError={onError} />;
}

function AttachmentArtwork({ attachment }: { attachment: DraftAttachment }) {
  const [broken, setBroken] = useState(false);
  if (canPreviewPhoto(attachment.contentType)) {
    return <span className="file-attachment-artwork is-image">
      <ImageIcon className="file-attachment-image-placeholder" size={18} aria-hidden="true" />
      {!broken && <PrivateAttachmentImage src={attachment.previewUrl ?? attachment.url} loading={attachment.staged ? "eager" : "lazy"} onError={() => setBroken(true)} />}
    </span>;
  }
  return <FileArtwork contentType={attachment.contentType} className="file-attachment-artwork" />;
}

export function FileAttachmentsField({ tripId, name = "attachments", locale = "en", defaultValue, disabled = false, onUploadingChange }: Props) {
  const thai = locale === "th";
  const fileInput = useRef<HTMLInputElement>(null);
  const pickerHintId = useId();
  const uploadedNames = useRef(new Set<string>());
  const previewUrls = useRef(new Set<string>());
  const [attachments, setAttachments] = useState<DraftAttachment[]>(defaultValue);
  const [uploadProgress, setUploadProgress] = useState("");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  useEffect(() => () => {
    for (const url of previewUrls.current) URL.revokeObjectURL(url);
    for (const fileName of uploadedNames.current) {
      void fetch(`/api/trips/${encodeURIComponent(tripId)}/files/${encodeURIComponent(fileName)}`, { method: "DELETE", keepalive: true }).catch(() => {});
    }
  }, [tripId]);

  async function uploadFiles(files: FileList | File[]) {
    const selected = [...files];
    const usedNames = new Set(attachments.map(({ name }) => name.trim().toLowerCase()));
    const uploadedNamesForToast: string[] = [];
    const failedNamesForToast: string[] = [];
    setError("");
    if (selected.length + attachments.length > 30) {
      setError(translate(thai, "fileAttachmentsField", "keepUpTo30FilesOnOneTripItem"));
      return;
    }

    onUploadingChange?.(true);
    for (const [index, file] of selected.entries()) {
      const contentType = tripFileContentType(file);
      if (!contentType) {
        setError(translate(thai, "fileAttachmentsField", "filenameChooseAPhotoPdfWordExcelPowerpointTextCalendarOrZipFile", { "fileName": file.name }));
        continue;
      }
      if (!file.size || file.size > MAX_TRIP_FILE_BYTES) {
        setError(translate(thai, "fileAttachmentsField", "filenameChooseAFileUpTo15Mb", { "fileName": file.name }));
        continue;
      }

      setUploadProgress(translate(thai, "fileAttachmentsField", "uploadingIndex1OfSelectedlength", { "index1": index + 1, "selectedLength": selected.length }));
      try {
        const ticketResponse = await fetch(`/api/trips/${encodeURIComponent(tripId)}/files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentType, sizeBytes: file.size }),
        });
        const ticketBody = await ticketResponse.json().catch(() => null) as UploadTicket | null;
        if (!ticketResponse.ok || !ticketBody?.uploadUrl || !ticketBody.fileUrl || !ticketBody.fileName) {
          throw new Error(translate(thai, "fileAttachmentsField", "prepareUploadFailed"));
        }

        const uploadResponse = await fetch(ticketBody.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": contentType },
          body: file,
        });
        if (!uploadResponse.ok) throw new Error(translate(thai, "fileAttachmentsField", "storageCouldNotSaveThisFileTryAgain"));

        const previewUrl = isTripImageType(contentType) ? URL.createObjectURL(file) : undefined;
        if (previewUrl) previewUrls.current.add(previewUrl);
        uploadedNames.current.add(ticketBody.fileName);
        const label = uniqueAttachmentName(file.name, usedNames, translate(thai, "fileAttachmentsField", "file"));
        usedNames.add(label.toLowerCase());
        setAttachments((current) => [...current, {
          fileName: ticketBody.fileName,
          name: label,
          url: ticketBody.fileUrl,
          contentType,
          sizeBytes: file.size,
          position: current.length,
          staged: true,
          previewUrl,
        }]);
        uploadedNamesForToast.push(file.name);
      } catch {
        failedNamesForToast.push(file.name);
      }
    }

    if (failedNamesForToast.length === 1) {
      toast({ kind: "error", message: uploadedNamesForToast.length
        ? translate(locale, "fileAttachmentsField", "someFilesUploadedOneFailed")
        : translate(locale, "fileAttachmentsField", "filenameUploadFailedTryAgain", { fileName: failedNamesForToast[0] }) });
    } else if (failedNamesForToast.length > 1) {
      toast({ kind: "error", message: uploadedNamesForToast.length
        ? translate(locale, "fileAttachmentsField", "someFilesUploadedSeveralFailed", { failed: failedNamesForToast.length })
        : translate(locale, "fileAttachmentsField", "someFilesCouldNotBeUploadedTryAgain", { count: failedNamesForToast.length }) });
    } else if (uploadedNamesForToast.length === 1) {
      toast({ kind: "success", message: translate(locale, "fileAttachmentsField", "fileUploadedSaveToAttach") });
    } else if (uploadedNamesForToast.length > 1) {
      toast({ kind: "success", message: translate(locale, "fileAttachmentsField", "filesUploadedSaveToAttach", { count: uploadedNamesForToast.length }) });
    }
    setUploadProgress("");
    onUploadingChange?.(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  function removeAttachment(fileName: string) {
    const removed = attachments.find((attachment) => attachment.fileName === fileName);
    if (!removed) return;
    setAttachments((current) => current.filter((attachment) => attachment.fileName !== fileName).map((attachment, position) => ({ ...attachment, position })));
    if (removed.staged) {
      void fetch(`/api/trips/${encodeURIComponent(tripId)}/files/${encodeURIComponent(fileName)}`, { method: "DELETE", keepalive: true })
        .then((response) => { if (response.ok || response.status === 404) uploadedNames.current.delete(fileName); })
        .catch(() => {});
    }
    if (removed.previewUrl) {
      URL.revokeObjectURL(removed.previewUrl);
      previewUrls.current.delete(removed.previewUrl);
    }
  }

  function renameAttachment(fileName: string, name: string) {
    setAttachments((current) => current.map((attachment) => attachment.fileName === fileName ? { ...attachment, name } : attachment));
  }

  const fileData = attachments.map(({ fileName, name: fileNameLabel, contentType, sizeBytes, position }) => ({
    fileName,
    name: fileNameLabel,
    contentType,
    sizeBytes,
    position,
  }));
  const busy = Boolean(uploadProgress);

  return <section className="file-attachments-field" aria-label={translate(thai, "fileAttachmentsField", "attachments")}>
    <Input ref={fileInput} className="file-attachments-native-input" type="file" multiple accept={TRIP_FILE_ACCEPT} aria-label={translate(thai, "fileAttachmentsField", "chooseFilesToAttach")} disabled={disabled || busy} onChange={(event) => {
      const files = event.currentTarget.files;
      if (files?.length) void uploadFiles(files);
    }} />
    <div className={`file-dropzone${dragging ? " is-dragging" : ""}`} onDragEnter={(event) => { event.preventDefault(); if (!disabled && !busy) setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => {
      if (event.currentTarget === event.target) setDragging(false);
    }} onDrop={(event) => {
      event.preventDefault();
      setDragging(false);
      if (!disabled && !busy && event.dataTransfer.files.length) void uploadFiles(event.dataTransfer.files);
    }}>
      <Button type="button" variant="ghost" className="file-picker-button" aria-label={translate(thai, "fileAttachmentsField", "attachFiles")} aria-describedby={pickerHintId}
        disabled={disabled || busy} onClick={() => fileInput.current?.click()}>
        <Paperclip className="file-picker-icon" aria-hidden="true" />
        <span className="file-dropzone-copy">
          <strong>{translate(thai, "fileAttachmentsField", "attachFiles")}</strong>
          <span id={pickerHintId}>{translate(thai, "fileAttachmentsField", "photosPdfsAndOtherFilesUpTo15MbEach")}</span>
        </span>
        {busy ? <LoaderCircle className="image-upload-spinner" aria-hidden="true" /> : <Plus aria-hidden="true" />}
      </Button>
    </div>
    {busy && <p className="field-hint" role="status">{uploadProgress}</p>}
    {attachments.length > 0 && <p className="file-attachments-hint">{translate(thai, "fileAttachmentsField", "editNamesBelowDuplicateNamesGetANumberFormatsStayVisibleInTheItinerary")}</p>}
    {attachments.length > 0 && <ul className="file-attachment-list">
      {attachments.map((attachment) => <li className="file-attachment-row" key={attachment.fileName}>
        <AttachmentArtwork attachment={attachment} />
        <span className="file-attachment-copy">
          {disabled
            ? <strong title={attachment.name}>{attachment.name}</strong>
            : <Input className="file-attachment-label" aria-label={`${translate(thai, "fileAttachmentsField", "displayNameFor")} ${attachment.name}`} title={attachment.name} required maxLength={180} value={attachment.name} onChange={(event) => renameAttachment(attachment.fileName, event.currentTarget.value)} />}
          <small><span className="file-format-label">{attachmentFormat(attachment.contentType)}</span> · {formatBytes(attachment.sizeBytes)}{attachment.staged ? (translate(thai, "fileAttachmentsField", "readyToSave")) : ""}</small>
        </span>
        <span className="file-attachment-actions">
          {!attachment.staged && <a className="file-attachment-open" href={attachment.url} target="_blank" rel="noreferrer" aria-label={`${translate(thai, "fileAttachmentsField", "open")} ${attachment.name}`}><ExternalLink size={16} /></a>}
          <Button type="button" variant="ghost" size="icon" className="file-attachment-remove" aria-label={`${translate(thai, "fileAttachmentsField", "remove")} ${attachment.name}`} disabled={disabled || busy} onClick={() => removeAttachment(attachment.fileName)}><Trash2 size={16} /></Button>
        </span>
      </li>)}
    </ul>}
    {error && <p className="file-attachments-error" role="alert">{error}</p>}
    <input type="hidden" name={name} value={JSON.stringify(fileData)} data-uploading={busy ? "true" : "false"} />
  </section>;
}

type FileResource = {
  key: string;
  name: string;
  url: string;
  contentType: string;
  sizeBytes?: number;
};

function savedFileResource({ fileName, name, url, contentType, sizeBytes }: AttachmentRecord): FileResource {
  return { key: fileName, name, url, contentType, sizeBytes };
}

function linkedFileResource(url: string, key: string, label?: string, kind: ResourceUrlKind = "auto"): FileResource {
  let fileName = "";
  try {
    const path = new URL(url, "https://example.invalid").pathname;
    fileName = decodeURIComponent(path.split("/").at(-1) ?? "");
  } catch {
    // Keep the saved link available even when its path cannot supply a filename.
  }
  let contentType = fileName.includes(".") ? tripFileContentType({ name: fileName, type: "" }) : "";
  if (kind === "photo") contentType = contentType && isTripImageType(contentType) ? contentType : "image/jpeg";
  else if (kind === "pdf") contentType = "application/pdf";
  else if (kind === "link") contentType = "";
  return { key, name: label || fileName, url, contentType };
}

function FileLinks({ files, thai = false }: { files: FileResource[]; thai?: boolean }) {
  if (!files.length) return null;
  return <div className="attached-files">
    {files.map(({ key, name, url, contentType, sizeBytes }) => {
      const linked = sizeBytes === undefined;
      const opensInBrowser = linked || contentType === "application/pdf" || isTripImageType(contentType);
      const ActionIcon = opensInBrowser ? ExternalLink : Download;
      const action = linked ? (translate(thai, "fileAttachmentsField", "openLink"))
        : opensInBrowser ? (translate(thai, "fileAttachmentsField", "view")) : (translate(thai, "fileAttachmentsField", "download"));
      return <a className="attached-file-link" key={key} href={url} target="_blank" rel="noreferrer">
        {canPreviewPhoto(contentType)
          ? <AttachedFilePreview key={url} src={url} />
          : <FileArtwork contentType={contentType} className="attached-file-artwork" />}
        <span className="attached-file-copy">
          <strong title={name}>{name}</strong>
          <small>
            <span className="file-format-label">{attachmentFormat(contentType)}</span>
            <span>{linked ? (translate(thai, "fileAttachmentsField", "fileLink")) : formatBytes(sizeBytes)}</span>
          </small>
        </span>
        <span className="attached-file-action"><span>{action}</span><ActionIcon size={14} aria-hidden="true" /></span>
      </a>;
    })}
  </div>;
}

export function AttachedFiles({ attachments }: { attachments: AttachmentRecord[] }) {
  return <FileLinks files={attachments.map(savedFileResource)} />;
}

function PhotoGallery({ photos, thai }: { photos: FileResource[]; thai: boolean }) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const currentIndex = photos.findIndex(({ key }) => key === activeKey);
  const current = photos[currentIndex];
  const photosLabel = translate(thai, "fileAttachmentsField", "photos");
  const photoLabel = translate(thai, "fileAttachmentsField", "photo");
  const unavailable = translate(thai, "fileAttachmentsField", "previewUnavailable");
  const nextLabel = translate(thai, "fileAttachmentsField", "nextPhoto");
  const previousLabel = translate(thai, "fileAttachmentsField", "previousPhoto");

  function movePhoto(step: number) {
    const next = photos[currentIndex + step];
    if (next) setActiveKey(next.key);
  }

  return <Dialog open={Boolean(current)} onOpenChange={(open) => { if (!open) setActiveKey(null); }}>
    <div className="timeline-photos">
      <h5>{photosLabel} {photos.length > 1 && <span className="timeline-file-count">({photos.length})</span>}</h5>
      <ul className="timeline-photo-grid" role="list" aria-label={photosLabel}>
        {photos.map(({ key, name, url }) => {
          const label = key === "cover" ? (translate(thai, "fileAttachmentsField", "viewPhoto"))
            : (translate(thai, "fileAttachmentsField", "viewName", { "name": name }));
          return <li key={key}>
            <button className="timeline-photo-trigger" type="button" aria-haspopup="dialog"
              aria-label={label}
              onClick={(event) => {
                event.currentTarget.focus({ preventScroll: true });
                setActiveKey(key);
              }}>
              <AttachedFilePreview key={url} src={url} fallbackLabel={unavailable} />
              {key !== "cover" && <span className="timeline-photo-caption">{name}</span>}
            </button>
          </li>;
        })}
      </ul>
    </div>
    {current && <AppDialog className="timeline-photo-dialog"
      title={current.key === "cover" ? photoLabel : current.name}
      closeLabel={translate(thai, "fileAttachmentsField", "closePhoto")}
      onPointerDownOutside={() => setActiveKey(null)}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          movePhoto(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      <div className="app-dialog-body timeline-photo-viewer">
        <AttachedFilePreview key={current.url} src={current.url} loading="eager" fallbackLabel={unavailable} />
        {photos.length > 1 && <>
          <Button className="timeline-photo-step timeline-photo-step-previous" variant="outline" size="icon" type="button"
            aria-label={previousLabel} disabled={currentIndex === 0} onClick={() => movePhoto(-1)}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button className="timeline-photo-step timeline-photo-step-next" variant="outline" size="icon" type="button"
            aria-label={nextLabel} disabled={currentIndex === photos.length - 1} onClick={() => movePhoto(1)}>
            <ChevronRight aria-hidden="true" />
          </Button>
        </>}
      </div>
      <div className="app-dialog-footer">
        {photos.length > 1 && <div className="timeline-photo-controls">
          <span role="status">{currentIndex + 1} / {photos.length}</span>
        </div>}
        <Button variant="outline" className="timeline-photo-original" asChild>
          <a href={current.url} target="_blank" rel="noreferrer">
            {translate(thai, "fileAttachmentsField", "openOriginal")}<ExternalLink aria-hidden="true" />
          </a>
        </Button>
      </div>
    </AppDialog>}
  </Dialog>;
}

export function TimelineResources({ attachments, imageUrl, links, thai }: {
  attachments: AttachmentRecord[];
  imageUrl: string | null;
  links: LinkRecord[];
  thai: boolean;
}) {
  // The stop's image is its own visual, while every uploaded file belongs in
  // Attachments even when that file is itself an image.
  const resources = attachments.map(savedFileResource);
  const webLinks: LinkRecord[] = [];
  const photos: FileResource[] = [];

  function addResource(resource: FileResource, kind: ResourceUrlKind, id: string, label: string) {
    if (kind === "photo" || isTripImageType(resource.contentType)) photos.push(resource);
    else if (resource.contentType) resources.push(resource);
    else webLinks.push({ id, url: resource.url, label: label || resource.name, position: webLinks.length });
  }

  if (imageUrl) {
    const detected = inferResourceUrlKind(imageUrl);
    const kind = detected === "auto" && !resourceUrlHasFileExtension(imageUrl) ? "photo" : detected;
    const resource = linkedFileResource(imageUrl, "cover", undefined, kind);
    addResource(resource, kind, "cover", resource.name);
  }

  for (const link of links) {
    const decoded = decodeResourceLabel(link.label);
    const kind = decoded.kind === "auto" ? inferResourceUrlKind(link.url) : decoded.kind;
    const label = resourceDisplayLabel(link.label, link.url);
    const resource = linkedFileResource(link.url, `link-${link.id}`, label, kind);
    addResource(resource, kind, link.id, label);
  }

  // Uploaded image attachments stay in the file list instead of becoming gallery tiles.
  const files = resources;
  const formats = [...new Set(files.map(({ contentType }) => attachmentFormat(contentType)))];
  const extraFormats = formats.length - 3;
  return <>
    {photos.length > 0 && <PhotoGallery photos={photos} thai={thai} />}
    {webLinks.length > 0 && <div className="timeline-links">
      {webLinks.map(({ id, url, label }) => (
        <a className="inline-action-link" key={id} href={url} target="_blank" rel="noreferrer"><span>{label}</span><ExternalLink size={13} aria-hidden="true" /></a>
      ))}
    </div>}
    {files.length > 0 && <details className="timeline-files">
      <summary>
        <Paperclip size={16} aria-hidden="true" />
        <span className="timeline-file-summary">
          <span>{translate(thai, "fileAttachmentsField", "attachments")} <span className="timeline-file-count">({files.length})</span></span>
          <small>{formats.slice(0, 3).join(" · ")}{extraFormats > 0 && ` · +${extraFormats}`}</small>
        </span>
        <ChevronDown className="details-chevron" aria-hidden="true" />
      </summary>
      <FileLinks files={files} thai={thai} />
    </details>}
  </>;
}

function AttachedFilePreview({ src, fallbackLabel, loading }: { src: string; fallbackLabel?: string; loading?: "eager" | "lazy" }) {
  const [broken, setBroken] = useState(false);
  return <span className="attached-file-preview">
    <span className="attachment-preview-placeholder" aria-hidden={loading !== "eager"}>
      <ImageIcon size={17} aria-hidden="true" />
      {broken && fallbackLabel && <span>{fallbackLabel}</span>}
    </span>
    {!broken && <PrivateAttachmentImage src={src} loading={loading} onError={() => setBroken(true)} />}
  </span>;
}
