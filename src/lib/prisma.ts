import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
  prismaClientClass?: typeof PrismaClient;
};

function createPrismaAdapter(connectionString: string) {
  const caBase64 = process.env.DATABASE_CA_CERT_BASE64?.replace(/\s+/g, "");

  if (!caBase64) {
    return new PrismaPg({ connectionString });
  }

  const ca = Buffer.from(caBase64, "base64").toString("utf8");
  if (!ca.trimStart().startsWith("-----BEGIN CERTIFICATE-----")) {
    throw new Error("DATABASE_CA_CERT_BASE64 must contain a base64-encoded PEM certificate.");
  }

  const url = new URL(connectionString);
  for (const parameter of ["ssl", "sslrootcert", "sslmode"]) {
    url.searchParams.delete(parameter);
  }

  const pool = new Pool({
    connectionString: url.toString(),
    ssl: { ca, rejectUnauthorized: true },
  });

  return new PrismaPg(pool, { disposeExternalPool: true });
}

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
      adapter: createPrismaAdapter(connectionString),
    });
    globalForPrisma.prismaClientClass = PrismaClient;
  }

  return globalForPrisma.prisma;
}
