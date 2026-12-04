"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

const roles = ["SUPERADMIN", "ADMIN", "USER", "VIEWER"] as const;

export async function changeRole(formData: FormData) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");
  const id = formData.get("id");
  const role = formData.get("role");
  if (typeof id !== "string" || typeof role !== "string" || !roles.includes(role as typeof roles[number])) {
    redirect("/system/users?error=invalid");
  }

  const result = await getPrismaClient().$transaction(async (tx) => {
    // Serialize role changes so concurrent demotions cannot remove the last superadmin.
    await tx.$executeRaw`LOCK TABLE "User" IN SHARE ROW EXCLUSIVE MODE`;
    const actor = await tx.user.findUnique({ where: { id: session.id } });
    if (actor?.role !== "SUPERADMIN") return "forbidden";
    const target = await tx.user.findUnique({ where: { id } });
    if (!target) return "invalid";
    if (target.role === "SUPERADMIN" && role !== "SUPERADMIN" && await tx.user.count({ where: { role: "SUPERADMIN" } }) <= 1) return "last";
    await tx.user.update({ where: { id }, data: { role: role as typeof roles[number] } });
    return "saved";
  }).catch(() => "failed" as const);
  revalidatePath("/system/users");
  revalidatePath("/trips");
  redirect(result === "saved" ? "/system/users?saved=1" : `/system/users?error=${result}`);
}
