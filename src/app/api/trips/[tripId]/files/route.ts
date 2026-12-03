import { getCurrentAccount } from "@/lib/accounts";
import { getPrismaClient } from "@/lib/prisma";
import { createTripFileUpload, getSupabaseStorageConfig, MAX_TRIP_FILE_BYTES, TRIP_FILE_TYPES } from "@/lib/supabase-storage";

export async function POST(request: Request, { params }: { params: Promise<{ tripId: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return Response.json({ error: "Sign in to upload files." }, { status: 401 });
  if (account.role === "VIEWER") return Response.json({ error: "This trip is view only." }, { status: 403 });

  const { tripId } = await params;
  const trip = await getPrismaClient().trip.findFirst({
    where: { id: tripId, ownerId: account.id },
    select: { id: true },
  });
  if (!trip) return Response.json({ error: "This trip is not available to your account." }, { status: 404 });
  if (!getSupabaseStorageConfig()) {
    return Response.json({ error: "Add SUPABASE_SECRET_KEY to .env.local to enable file uploads." }, { status: 503 });
  }

  let contentType = "";
  let sizeBytes = 0;
  try {
    const body = await request.json() as { contentType?: unknown; sizeBytes?: unknown };
    if (typeof body.contentType === "string") contentType = body.contentType.trim().toLowerCase();
    if (typeof body.sizeBytes === "number") sizeBytes = body.sizeBytes;
  } catch {
    return Response.json({ error: "Choose a file to upload." }, { status: 400 });
  }

  if (!Object.hasOwn(TRIP_FILE_TYPES, contentType)) {
    return Response.json({ error: "Use a PDF, photo, or supported document." }, { status: 400 });
  }
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_TRIP_FILE_BYTES) {
    return Response.json({ error: "Choose a file up to 15 MB." }, { status: 400 });
  }

  try {
    const upload = await createTripFileUpload(tripId, contentType);
    return Response.json({ ...upload, contentType, sizeBytes }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Could not prepare file storage. Check the Supabase server key and try again." }, { status: 502 });
  }
}
