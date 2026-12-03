import { randomBytes } from "node:crypto";
import { getCurrentAccount } from "@/lib/accounts";
import { getPrismaClient } from "@/lib/prisma";

async function owner(tripId: string) {
  const account = await getCurrentAccount();
  if (!account || account.role === "VIEWER") return false;
  return Boolean(await getPrismaClient().trip.findFirst({ where: { id: tripId, ownerId: account.id }, select: { id: true } }));
}
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
type Context = { params: Promise<{ tripId: string }> };
export async function GET(_request: Request, { params }: Context) {
  const { tripId } = await params;
  if (!await owner(tripId)) return json({ error: "Trip owner access required." }, 403);
  return json({ link: await getPrismaClient().tripPublicLink.findUnique({ where: { tripId } }) });
}
export async function POST(request: Request, { params }: Context) {
  const { tripId } = await params;
  if (!await owner(tripId)) return json({ error: "Trip owner access required." }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid settings." }, 400); }
  if (!body || typeof body !== "object" || typeof body.includeCosts !== "boolean" || typeof body.includeAttachments !== "boolean") return json({ error: "Invalid settings." }, 400);
  const expiresAt = body.expiresAt === null ? null : typeof body.expiresAt === "string" ? new Date(body.expiresAt) : new Date(NaN);
  if (expiresAt && (!Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now())) return json({ error: "Choose an expiry in the future." }, 400);
  const settings = { expiresAt, includeCosts: body.includeCosts, includeAttachments: body.includeAttachments };
  const link = await getPrismaClient().tripPublicLink.upsert({ where: { tripId }, create: { tripId, token: randomBytes(32).toString("hex"), ...settings }, update: settings });
  return json({ link });
}
export async function DELETE(_request: Request, { params }: Context) {
  const { tripId } = await params;
  if (!await owner(tripId)) return json({ error: "Trip owner access required." }, 403);
  await getPrismaClient().tripPublicLink.deleteMany({ where: { tripId } });
  return json({ ok: true });
}
