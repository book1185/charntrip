import { getCurrentUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";
import { downloadTripImage, getSupabaseStorageConfig, TRIP_IMAGE_TYPES } from "@/lib/supabase-storage";

const IMAGE_NAME_PATTERN = /^[0-9a-f-]{36}\.(?:avif|gif|jpg|png|webp)$/;

export async function GET(_request: Request, { params }: { params: Promise<{ tripId: string; imageName: string }> }) {
  const { tripId, imageName } = await params;
  if (!IMAGE_NAME_PATTERN.test(imageName)) return new Response(null, { status: 404 });

  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });

  const trip = await getPrismaClient().trip.findFirst({
    where: { id: tripId, OR: [{ ownerId: user.id }, { shares: { some: { userId: user.id } } }] },
    select: { id: true },
  });
  if (!trip) return new Response(null, { status: 404 });
  if (!getSupabaseStorageConfig()) return new Response(null, { status: 503 });

  const image = await downloadTripImage(tripId, imageName);
  if (!image) return new Response(null, { status: 503 });
  if (image.status === 404) return new Response(null, { status: 404 });
  if (!image.ok || !image.body) return new Response(null, { status: 502 });

  const extension = imageName.slice(imageName.lastIndexOf(".") + 1);
  const contentType = Object.entries(TRIP_IMAGE_TYPES).find(([, value]) => value === extension)?.[0] ?? "application/octet-stream";
  return new Response(image.body, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
