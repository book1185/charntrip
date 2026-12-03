import { getCurrentAccount } from "@/lib/accounts";
import { getPrismaClient } from "@/lib/prisma";
import { createTripImageUpload, getSupabaseStorageConfig, TRIP_IMAGE_TYPES } from "@/lib/supabase-storage";

export async function POST(request: Request, { params }: { params: Promise<{ tripId: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return Response.json({ error: "Sign in to upload an image." }, { status: 401 });
  if (account.role === "VIEWER") return Response.json({ error: "This trip is view only." }, { status: 403 });

  const { tripId } = await params;
  const trip = await getPrismaClient().trip.findFirst({
    where: { id: tripId, ownerId: account.id },
    select: { id: true },
  });
  if (!trip) return Response.json({ error: "This trip is not available to your account." }, { status: 404 });

  if (!getSupabaseStorageConfig()) {
    return Response.json({ error: "Add SUPABASE_SECRET_KEY to .env.local to enable image uploads." }, { status: 503 });
  }

  let contentType = "";
  try {
    const body = await request.json() as { contentType?: unknown };
    if (typeof body.contentType === "string") contentType = body.contentType;
  } catch {
    return Response.json({ error: "Choose an image to upload." }, { status: 400 });
  }

  if (!Object.hasOwn(TRIP_IMAGE_TYPES, contentType.trim().toLowerCase())) {
    return Response.json({ error: "Use a JPG, PNG, WebP, GIF, or AVIF image." }, { status: 400 });
  }

  try {
    const upload = await createTripImageUpload(tripId, contentType);
    return Response.json(upload, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Could not prepare image storage. Check the Supabase server key and try again." }, { status: 502 });
  }
}
