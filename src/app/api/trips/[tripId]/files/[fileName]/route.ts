import { attachmentDownloadName } from "@/lib/attachment-download-name";
import { getCurrentAccount } from "@/lib/accounts";
import { getCurrentUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";
import { deleteTripFileObject, downloadTripFile, getSupabaseStorageConfig, TRIP_FILE_TYPES } from "@/lib/supabase-storage";

const FILE_NAME_PATTERN = /^[0-9a-f-]{36}\.(?:avif|gif|jpg|png|webp|heic|heif|pdf|doc|docx|xls|xlsx|ppt|pptx|zip|ics|csv|txt)$/;

export async function GET(_request: Request, { params }: { params: Promise<{ tripId: string; fileName: string }> }) {
  const { tripId, fileName } = await params;
  if (!FILE_NAME_PATTERN.test(fileName)) return new Response(null, { status: 404 });

  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const db = getPrismaClient();
  const [trip, attachment] = await Promise.all([
    db.trip.findFirst({
      where: { id: tripId, OR: [{ ownerId: user.id }, { shares: { some: { userId: user.id } } }] },
      select: { id: true },
    }),
    db.tripAttachment.findUnique({ where: { tripId_fileName: { tripId, fileName } } }),
  ]);
  if (!trip || !attachment) return new Response(null, { status: 404 });
  if (!getSupabaseStorageConfig()) return new Response(null, { status: 503 });

  const file = await downloadTripFile(tripId, fileName);
  if (!file) return new Response(null, { status: 503 });
  if (file.status === 404) return new Response(null, { status: 404 });
  if (!file.ok || !file.body) return new Response(null, { status: 502 });

  const inline = attachment.contentType.startsWith("image/") || attachment.contentType === "application/pdf";
  const safeName = attachmentDownloadName(attachment.name, attachment.contentType, fileName);
  const asciiName = safeName.replace(/[^\x20-\x7e]/g, "_");
  return new Response(file.body, {
    headers: {
      "Content-Type": Object.hasOwn(TRIP_FILE_TYPES, attachment.contentType) ? attachment.contentType : "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'",
    },
  });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ tripId: string; fileName: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return Response.json({ error: "Sign in to remove this upload." }, { status: 401 });
  if (account.role === "VIEWER") return Response.json({ error: "This trip is view only." }, { status: 403 });

  const { tripId, fileName } = await params;
  if (!FILE_NAME_PATTERN.test(fileName)) return Response.json({ error: "File not found." }, { status: 404 });
  const db = getPrismaClient();
  const trip = await db.trip.findFirst({ where: { id: tripId, ownerId: account.id }, select: { id: true } });
  if (!trip) return Response.json({ error: "This trip is not available to your account." }, { status: 404 });
  const attached = await db.tripAttachment.findUnique({ where: { tripId_fileName: { tripId, fileName } }, select: { id: true } });
  if (attached) return Response.json({ error: "Save the editor to remove an attached file." }, { status: 409 });
  if (!getSupabaseStorageConfig()) return Response.json({ error: "File storage is not configured." }, { status: 503 });

  try {
    const removed = await deleteTripFileObject(tripId, fileName);
    return removed ? new Response(null, { status: 204 }) : Response.json({ error: "Could not remove this upload." }, { status: 502 });
  } catch {
    return Response.json({ error: "Could not remove this upload." }, { status: 502 });
  }
}
