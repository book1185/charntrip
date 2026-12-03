import "server-only";
import { MAX_TRIP_FILE_BYTES, MAX_TRIP_IMAGE_BYTES, TRIP_FILE_TYPES, TRIP_IMAGE_TYPES } from "@/lib/trip-file-types";

export const TRIP_IMAGE_BUCKET = "itinerary-private-images";
export const TRIP_FILE_BUCKET = "itinerary-private-files";
export { MAX_TRIP_FILE_BYTES, MAX_TRIP_IMAGE_BYTES, TRIP_FILE_TYPES, TRIP_IMAGE_TYPES };

type FileTypes = Record<string, string>;

type StorageConfig = {
  projectUrl: string;
  apiUrl: string;
  key: string;
};

const bucketSetups = new Map<string, Promise<void>>();

export function getSupabaseStorageConfig(): StorageConfig | null {
  const projectUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!projectUrl || !key) return null;

  try {
    const parsed = new URL(projectUrl);
    if (!/^https?:$/.test(parsed.protocol)) return null;
  } catch {
    return null;
  }

  return { projectUrl, apiUrl: `${projectUrl}/storage/v1`, key };
}

function storageHeaders(config: StorageConfig): Headers {
  const headers = new Headers({ apikey: config.key });
  // New Supabase secret keys are API keys, not JWTs. Legacy service_role keys
  // are JWTs and are accepted as bearer tokens by the Storage API.
  if (!config.key.startsWith("sb_secret_")) headers.set("Authorization", `Bearer ${config.key}`);
  return headers;
}

function encodedPath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function storageUrl(config: StorageConfig, path: string) {
  return `${config.apiUrl}${path}`;
}

async function setupBucket(config: StorageConfig, bucketName: string, maxBytes: number, types: FileTypes) {
  const headers = storageHeaders(config);
  const bucketUrl = storageUrl(config, `/bucket/${encodeURIComponent(bucketName)}`);
  const existing = await fetch(bucketUrl, { headers, cache: "no-store" });

  if (existing.ok) {
    const bucket = await existing.json() as { public?: boolean; file_size_limit?: number | null; allowed_mime_types?: string[] | null };
    const allowedTypes = Object.keys(types).sort();
    const currentTypes = [...(bucket.allowed_mime_types ?? [])].sort();
    if (bucket.public !== false || bucket.file_size_limit !== maxBytes || allowedTypes.join("|") !== currentTypes.join("|")) {
      headers.set("Content-Type", "application/json");
      const updated = await fetch(bucketUrl, {
        method: "PUT",
        headers,
        body: JSON.stringify({ public: false, file_size_limit: maxBytes, allowed_mime_types: Object.keys(types) }),
        cache: "no-store",
      });
      if (!updated.ok) throw new Error("Could not secure the Supabase file bucket.");
    }
    return;
  }

  headers.set("Content-Type", "application/json");
  const created = await fetch(storageUrl(config, "/bucket"), {
    method: "POST",
    headers,
    body: JSON.stringify({ id: bucketName, name: bucketName, public: false, file_size_limit: maxBytes, allowed_mime_types: Object.keys(types) }),
    cache: "no-store",
  });

  // Another app instance may have created this dedicated bucket at the same time.
  if (!created.ok && created.status !== 409) throw new Error("Could not create the Supabase file bucket.");
}

async function ensureBucket(config: StorageConfig, bucketName: string, maxBytes: number, types: FileTypes) {
  if (!bucketSetups.has(bucketName)) {
    bucketSetups.set(bucketName, setupBucket(config, bucketName, maxBytes, types).catch((error: unknown) => {
      bucketSetups.delete(bucketName);
      throw error;
    }));
  }
  await bucketSetups.get(bucketName);
}

async function createTripUpload(tripId: string, contentType: string, bucketName: string, maxBytes: number, types: FileTypes) {
  const config = getSupabaseStorageConfig();
  if (!config) throw new Error("Add SUPABASE_SECRET_KEY and SUPABASE_URL to enable file uploads.");

  const normalizedType = contentType.trim().toLowerCase();
  if (!Object.hasOwn(types, normalizedType)) throw new Error("Unsupported file type.");
  await ensureBucket(config, bucketName, maxBytes, types);

  const fileName = `${crypto.randomUUID()}.${types[normalizedType]}`;
  const objectPath = `${tripId}/${fileName}`;
  const signPath = `/object/upload/sign/${encodeURIComponent(bucketName)}/${encodedPath(objectPath)}`;
  const headers = storageHeaders(config);
  headers.set("Content-Type", "application/json");
  const response = await fetch(storageUrl(config, signPath), {
    method: "POST",
    headers,
    body: JSON.stringify({ upsert: false }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not prepare a Supabase file upload.");

  const result = await response.json() as { token?: unknown };
  if (typeof result.token !== "string" || !result.token) throw new Error("Supabase returned an invalid upload token.");

  return {
    fileName,
    fileUrl: `/api/trips/${encodeURIComponent(tripId)}/files/${encodeURIComponent(fileName)}`,
    uploadUrl: `${storageUrl(config, signPath)}?token=${encodeURIComponent(result.token)}`,
  };
}

export async function createTripImageUpload(tripId: string, contentType: string) {
  const upload = await createTripUpload(tripId, contentType, TRIP_IMAGE_BUCKET, MAX_TRIP_IMAGE_BYTES, TRIP_IMAGE_TYPES);
  return { imageName: upload.fileName, imageUrl: upload.fileUrl.replace("/files/", "/images/"), uploadUrl: upload.uploadUrl };
}

export function createTripFileUpload(tripId: string, contentType: string) {
  return createTripUpload(tripId, contentType, TRIP_FILE_BUCKET, MAX_TRIP_FILE_BYTES, TRIP_FILE_TYPES);
}

export async function downloadTripImage(tripId: string, imageName: string) {
  const config = getSupabaseStorageConfig();
  if (!config) return null;

  const objectPath = `${tripId}/${imageName}`;
  return fetch(storageUrl(config, `/object/${encodeURIComponent(TRIP_IMAGE_BUCKET)}/${encodedPath(objectPath)}`), {
    headers: storageHeaders(config),
    cache: "no-store",
  });
}

export async function deleteTripImageObject(tripId: string, imageName: string) {
  const config = getSupabaseStorageConfig();
  if (!config) return false;
  const objectPath = `${tripId}/${imageName}`;
  const response = await fetch(storageUrl(config, `/object/${encodeURIComponent(TRIP_IMAGE_BUCKET)}/${encodedPath(objectPath)}`), {
    method: "DELETE",
    headers: storageHeaders(config),
    cache: "no-store",
  });
  return response.ok || response.status === 404;
}

export async function downloadTripFile(tripId: string, fileName: string) {
  const config = getSupabaseStorageConfig();
  if (!config) return null;
  const objectPath = `${tripId}/${fileName}`;
  return fetch(storageUrl(config, `/object/${encodeURIComponent(TRIP_FILE_BUCKET)}/${encodedPath(objectPath)}`), {
    headers: storageHeaders(config),
    cache: "no-store",
  });
}

export async function deleteTripFileObject(tripId: string, fileName: string) {
  const config = getSupabaseStorageConfig();
  if (!config) return false;
  const objectPath = `${tripId}/${fileName}`;
  const response = await fetch(storageUrl(config, `/object/${encodeURIComponent(TRIP_FILE_BUCKET)}/${encodedPath(objectPath)}`), {
    method: "DELETE",
    headers: storageHeaders(config),
    cache: "no-store",
  });
  return response.ok || response.status === 404;
}
