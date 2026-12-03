import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
  prismaClientClass?: typeof PrismaClient;
};

export function getPrismaClient() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "Add DATABASE_URL to .env.local before using Prisma. See .env.example for the Supabase connection format.",
    );
  }

  // A regenerated client can replace the constructor during Next.js hot reload.
  if (!globalForPrisma.prisma || globalForPrisma.prismaClientClass !== PrismaClient) {
    globalForPrisma.prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
    globalForPrisma.prismaClientClass = PrismaClient;
  }

  return globalForPrisma.prisma;
}
