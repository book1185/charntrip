import "server-only";

import { createSecureContext } from "node:tls";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
  prismaClientClass?: typeof PrismaClient;
};

function createPrismaAdapter(connectionString: string) {
  const caValue = process.env.DATABASE_CA_CERT_BASE64?.trim();

  if (!caValue) {
    return new PrismaPg({ connectionString });
  }

  const pemHeader = "-----BEGIN CERTIFICATE-----";
  const ca = caValue.startsWith(pemHeader)
    ? caValue.replace(/\\n/g, "\n")
    : Buffer.from(caValue.replace(/\s+/g, ""), "base64").toString("utf8").trim();

  try {
    if (!ca.startsWith(pemHeader)) throw new Error("Missing PEM header.");
    createSecureContext({ ca });
  } catch {
    throw Object.assign(new Error("Set DATABASE_CA_CERT_BASE64 to the Supabase CA PEM or its base64 encoding."), {
      code: "DB_CA_INVALID",
    });
  }

  let url: URL;
  try {
    url = new URL(connectionString);
    if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
      throw new Error("Unsupported database protocol.");
    }
  } catch {
    throw Object.assign(new Error("Set DATABASE_URL to a PostgreSQL connection URL."), {
      code: "DB_URL_INVALID",
    });
  }

  if (url.searchParams.has("sslcert") || url.searchParams.has("sslkey")) {
    throw Object.assign(new Error("The inline database CA cannot be combined with client certificate files."), {
      code: "DB_TLS_CLIENT_FILES",
    });
  }

  for (const parameter of ["ssl", "sslrootcert", "sslmode"]) {
    url.searchParams.delete(parameter);
  }

  return new PrismaPg({
    connectionString: url.toString(),
    ssl: { ca, rejectUnauthorized: true },
  });
}

export function getPrismaClient() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw Object.assign(new Error("Set DATABASE_URL before using Prisma."), {
      code: "DB_URL_MISSING",
    });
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
