import "server-only";

import { cache } from "react";
import { getCurrentUser, type AuthUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

const INITIAL_SUPERADMIN = "aussarassakorn1185@gmail.com";

// The role is assigned only on creation, so later changes are never overwritten.
export async function syncAccount(user: AuthUser) {
  const email = user.email.trim().toLowerCase();
  return getPrismaClient().user.upsert({
    where: { id: user.id },
    create: {
      id: user.id,
      email,
      name: user.name,
      picture: user.picture,
      role: email === INITIAL_SUPERADMIN ? "SUPERADMIN" : "USER",
    },
    update: { email, name: user.name, picture: user.picture ?? null },
  });
}

export const getCurrentAccount = cache(async () => {
  const user = await getCurrentUser();
  return user ? syncAccount(user) : null;
});
