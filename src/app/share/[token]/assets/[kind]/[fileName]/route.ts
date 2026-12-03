import { attachmentDownloadName } from "@/lib/attachment-download-name";
import { getPublicLink } from "@/lib/public-trip";
import { getPrismaClient } from "@/lib/prisma";
import { downloadTripFile, downloadTripImage } from "@/lib/supabase-storage";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string; kind: string; fileName: string }> }) {
  const { token, kind, fileName } = await params;
  if (!["images", "files"].includes(kind) || !/^[a-f0-9-]{36}\.[a-z0-9]+$/.test(fileName)) return new Response(null, { status: 404 });
  const link = await getPublicLink(token);
  if (!link) return new Response(null, { status: 404 });
  const db = getPrismaClient();
  const tripId = link.tripId;
  const path = `/api/trips/${encodeURIComponent(tripId)}/${kind}/${encodeURIComponent(fileName)}`;
  const attachment = kind === "files" && link.includeAttachments
    ? await db.tripAttachment.findUnique({ where: { tripId_fileName: { tripId, fileName } } })
    : null;
  let allowed = false;
  if (kind === "images") {
    allowed = Boolean(await db.trip.findFirst({ where: { id: tripId, OR: [
      { coverImageUrl: path }, { items: { some: { imageUrl: path } } },
      { bookings: { some: { status: "ACTIVE", imageUrl: path } } },
    ] }, select: { id: true } }));
  } else if (attachment) {
    const where = { id: attachment.ownerId, tripId };
    if (attachment.ownerType === "TRIP") allowed = attachment.ownerId === tripId;
    if (attachment.ownerType === "STOP") allowed = Boolean(await db.itineraryItem.findFirst({ where, select: { id: true } }));
    if (attachment.ownerType === "BOOKING") allowed = Boolean(await db.booking.findFirst({ where: { ...where, status: "ACTIVE" }, select: { id: true } }));
    if (attachment.ownerType === "COST" && link.includeCosts) allowed = Boolean(await db.moneyEntry.findFirst({ where, select: { id: true } }));
  }
  if (!allowed) return new Response(null, { status: 404 });
  const response = await (kind === "files" ? downloadTripFile : downloadTripImage)(tripId, fileName);
  if (!response?.ok || !response.body) return new Response(null, { status: 502 });
  const contentType = attachment?.contentType ?? response.headers.get("content-type") ?? "application/octet-stream";
  const inline = contentType.startsWith("image/") || contentType === "application/pdf";
  const name = attachment ? attachmentDownloadName(attachment.name, attachment.contentType, fileName) : fileName;
  return new Response(response.body, { headers: {
    "Content-Type": contentType,
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "sandbox; default-src 'none'",
  } });
}
