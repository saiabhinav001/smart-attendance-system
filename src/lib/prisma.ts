import { PrismaClient } from "@prisma/client";

/**
 * Single PrismaClient instance shared across the app.
 *
 * Next.js (App Router) hot-reloads modules in development, which would
 * otherwise spawn a new PrismaClient on every reload and exhaust the database
 * connection pool. We cache the instance on `globalThis` so exactly one client
 * exists per process.
 *
 * Runtime traffic uses the pooled `DATABASE_URL` (Supabase PgBouncer). Append
 * `?pgbouncer=true` to that URL so Prisma disables prepared statements — this
 * removes the "prepared statement already exists / does not exist" errors that
 * occur in PgBouncer transaction mode. Migrations use the direct `DIRECT_URL`
 * (configured via `directUrl` in schema.prisma).
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
