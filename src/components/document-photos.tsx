"use client";

import { useId, useRef, useState, type MouseEvent } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, ImageOff, Image as ImageIcon, Maximize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { translate } from "@/lib/messages";

type Photo = { key: string; href: string; label: string };

function FullPhoto({ photo, thai }: { photo: Photo; thai: boolean }) {
  const [failed, setFailed] = useState(false);

  if (failed) return <p className="document-photo-unavailable" role="status">
    <ImageOff aria-hidden="true" />
    {translate(thai, "fileAttachmentsField", "previewUnavailable")}
  </p>;

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={photo.href} alt={photo.label} onError={() => setFailed(true)} />;
}

export function DocumentPhotos({ photos, thai, cover = false, attachmentFormat }: {
  photos: Photo[];
  thai: boolean;
  cover?: boolean;
  attachmentFormat?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLAnchorElement>(null);
  const titleId = useId();
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const index = photos.findIndex(photo => photo.key === activeKey);
  const current = photos[index];
  const t = (key: "photo" | "viewPhoto" | "closePhoto" | "previousPhoto" | "nextPhoto" | "openOriginal") =>
    translate(thai, "fileAttachmentsField", key);

  function move(step: number) {
    const photo = photos[index + step];
    if (photo) setActiveKey(photo.key);
  }

  function open(event: MouseEvent<HTMLAnchorElement>, photo: Photo) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const viewer = dialog.current;
    if (!viewer || typeof viewer.showModal !== "function") return;

    opener.current = event.currentTarget;
    viewer.showModal();
    event.preventDefault();
    setActiveKey(photo.key);
  }

  return <>
    <div className={attachmentFormat ? "document-image-file" : cover ? "document-cover-media" : "document-gallery"} data-photo-count={photos.length}>
      {photos.map(photo => {
        const label = photo.label ? translate(thai, "fileAttachmentsField", "viewName", { name: photo.label }) : t("viewPhoto");
        return <a key={photo.key} href={photo.href} target="_blank" rel="noopener noreferrer"
          className={attachmentFormat ? "inline-action-link document-action" : "document-resource-photo"}
          aria-haspopup="dialog" aria-label={label} onClick={event => open(event, photo)}
        >
          {attachmentFormat ? <>
            <ImageIcon size={14} aria-hidden="true" />
            <span>{photo.label}</span>
            <small className="document-file-format">{attachmentFormat}</small>
          </> : <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={cover ? "document-cover-photo" : "document-stop-photo"} src={photo.href} alt="" loading={cover ? "eager" : "lazy"} />
            <span className="document-photo-expand"><Maximize2 size={15} aria-hidden="true" /></span>
          </>}
        </a>;
      })}
    </div>
    <dialog ref={dialog} className="document-photo-dialog" aria-labelledby={titleId}
      onClick={event => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onClose={() => {
        setActiveKey(null);
        opener.current?.focus({ preventScroll: true });
        opener.current = null;
      }}
      onKeyDown={event => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }}
    >
      <header className="app-dialog-heading">
        <h2 id={titleId} className="app-dialog-copy" data-slot="dialog-title">{current?.label || t("photo")}</h2>
        <Button autoFocus type="button" variant="ghost" size="icon" aria-label={t("closePhoto")} onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" />
        </Button>
      </header>
      {current && <>
        <div className="app-dialog-body document-photo-viewer">
          <FullPhoto key={current.href} photo={current} thai={thai} />
        </div>
        <div className="app-dialog-footer document-photo-controls">
          {photos.length > 1 && <div className="timeline-photo-controls">
            <Button type="button" variant="ghost" size="icon" aria-label={t("previousPhoto")} aria-disabled={index === 0} onClick={() => move(-1)}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span role="status">{index + 1} / {photos.length}</span>
            <Button type="button" variant="ghost" size="icon" aria-label={t("nextPhoto")} aria-disabled={index === photos.length - 1} onClick={() => move(1)}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>}
          <Button variant="outline" className="timeline-photo-original" asChild>
            <a href={current.href} target="_blank" rel="noopener noreferrer">{t("openOriginal")}<ExternalLink aria-hidden="true" /></a>
          </Button>
        </div>
      </>}
    </dialog>
  </>;
}
