"use client";

import { translate } from "@/lib/messages";
import { useRef, useState, type InputHTMLAttributes } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(["image/avif", "image/gif", "image/jpeg", "image/png", "image/webp"]);

type Props = Pick<InputHTMLAttributes<HTMLInputElement>, "id" | "aria-invalid" | "aria-describedby"> & {
  tripId: string;
  name: string;
  defaultValue: string;
  locale?: string;
  disabled?: boolean;
  uploadOnly?: boolean;
};

type UploadTicket = { imageUrl: string; uploadUrl: string };

export function ImageUploadField({ tripId, name, defaultValue, locale = "en", disabled = false, uploadOnly = false, id, ...inputAccessibility }: Props) {
  const thai = locale === "th";
  const fileInput = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  async function uploadFile(file: File) {
    setError("");

    if (!ACCEPTED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      setError(translate(thai, "imageUploadField", "useAJpgPngWebpGifOrAvifImage"));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError(translate(thai, "imageUploadField", "chooseAnImageUpTo4Mb"));
      return;
    }

    setUploading(true);
    try {
      const ticketResponse = await fetch(`/api/trips/${encodeURIComponent(tripId)}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type }),
      });
      const ticketBody = await ticketResponse.json().catch(() => null) as UploadTicket & { error?: string } | null;
      if (!ticketResponse.ok || !ticketBody?.uploadUrl || !ticketBody.imageUrl) {
        throw new Error(translate(thai, "imageUploadField", "prepareUploadFailed"));
      }

      const uploadResponse = await fetch(ticketBody.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!uploadResponse.ok) throw new Error(translate(thai, "imageUploadField", "supabaseCouldNotSaveThisImageTryASmallerFile"));

      setValue(ticketBody.imageUrl);
      toast({ kind: "success", message: translate(thai, "imageUploadField", "imageUploadedSaveTheFormToKeepIt") });
    } catch (cause) {
      const specificMessages = [
        translate(thai, "imageUploadField", "prepareUploadFailed"),
        translate(thai, "imageUploadField", "supabaseCouldNotSaveThisImageTryASmallerFile"),
      ];
      const message = cause instanceof Error && specificMessages.includes(cause.message) ? cause.message : translate(thai, "imageUploadField", "uploadFailed");
      toast({ kind: "error", message });
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return <div className="image-upload-field">
    {uploadOnly
      ? <input type="hidden" name={name} value={value} disabled={disabled} />
      : <Input className="planner-input" id={id} name={name} type="text" inputMode="url" aria-label={id ? undefined : (translate(thai, "imageUploadField", "imageUrl"))} {...inputAccessibility} maxLength={1000} value={value} onChange={(event) => { setValue(event.target.value); setError(""); }} placeholder="https://…" disabled={disabled || uploading} />}
    <div className="image-upload-actions">
      <Input ref={fileInput} className="image-upload-native-input" type="file" accept="image/avif,image/gif,image/jpeg,image/png,image/webp" aria-label={translate(thai, "imageUploadField", "chooseAnImage")} disabled={disabled || uploading} onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        if (file) void uploadFile(file);
      }} />
      <Button type="button" variant="outline" className="image-upload-button" disabled={disabled || uploading} onClick={() => fileInput.current?.click()}>
        {uploading ? <LoaderCircle size={16} className="image-upload-spinner" /> : <ImagePlus size={16} />}
        {uploading ? (translate(thai, "imageUploadField", "uploading")) : (translate(thai, "imageUploadField", "uploadImage"))}
      </Button>
      {value && <Button type="button" variant="outline" className="image-remove-button" disabled={disabled || uploading} onClick={() => { setValue(""); setError(""); }}><X size={16} />{translate(thai, "imageUploadField", "removeImage")}</Button>}
      <span className="image-upload-limit">{translate(thai, "imageUploadField", "jpgPngWebpGifOrAvifUpTo4Mb")}</span>
    </div>
    {error && <small className="image-upload-error" role="alert">{error}</small>}
  </div>;
}
