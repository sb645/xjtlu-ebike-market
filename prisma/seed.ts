/**
 * Idempotent demo seed. Run with:  npx tsx prisma/seed.ts
 *
 * - Wipes all business tables in FK-safe order, then inserts the deterministic
 *   causal dataset from `generateSeedDataset()` inside one transaction.
 * - The clock is injected here (the generator itself never reads it), so every
 *   reset re-anchors the 6-month history to "now" and charts stay populated.
 * - Optional env overrides: SEED_VALUE (integer PRNG seed), SEED_NOW (ISO date).
 */
import { Prisma, PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../src/lib/seed/catalog";
import { DEFAULT_SEED, generateSeedDataset } from "../src/lib/seed/generator";

function resolveSeed(): number {
  const raw = process.env.SEED_VALUE;
  if (!raw) return DEFAULT_SEED;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) throw new Error(`SEED_VALUE must be an integer, got "${raw}"`);
  return parsed;
}

function resolveNow(): Date {
  const raw = process.env.SEED_NOW;
  const now = raw ? new Date(raw) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error(`SEED_NOW must be an ISO date, got "${raw}"`);
  return now;
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    try {
      process.loadEnvFile?.(".env");
    } catch {
      // Ignore if .env is not present and env vars are injected by runtime
    }
  }
  const startedAt = performance.now();
  const seed = resolveSeed();
  const now = resolveNow();
  const dataset = generateSeedDataset({ now, seed });

  // One scrypt hash shared by all demo accounts keeps the seed sub-second.
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const prisma = new PrismaClient();
  try {
    await prisma.$transaction(
      [
        // Children first, parents last (FK-safe; independent of cascade rules).
        prisma.analyticsEvent.deleteMany(),
        prisma.favorite.deleteMany(),
        prisma.auditLog.deleteMany(),
        prisma.reservation.deleteMany(),
        prisma.session.deleteMany(),
        prisma.uploadedImage.deleteMany(),
        prisma.vehicle.deleteMany(),
        prisma.user.deleteMany(),

        prisma.user.createMany({
          data: dataset.users.map((user) => ({ ...user, passwordHash })),
        }),
        prisma.vehicle.createMany({ data: dataset.vehicles }),
        prisma.reservation.createMany({ data: dataset.reservations }),
        prisma.favorite.createMany({ data: dataset.favorites }),
        prisma.analyticsEvent.createMany({ data: dataset.analyticsEvents }),
        prisma.auditLog.createMany({
          data: dataset.auditLogs.map((log) => ({
            ...log,
            metadata: log.metadata ?? Prisma.DbNull,
          })),
        }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    const [users, vehicles, reservations, completed, favorites, events, audits, pendingReview] =
      await Promise.all([
        prisma.user.count(),
        prisma.vehicle.count(),
        prisma.reservation.count(),
        prisma.reservation.count({ where: { status: "COMPLETED" } }),
        prisma.favorite.count(),
        prisma.analyticsEvent.count(),
        prisma.auditLog.count(),
        prisma.vehicle.count({ where: { moderationStatus: "PENDING_REVIEW" } }),
      ]);

    const elapsed = ((performance.now() - startedAt) / 1000).toFixed(2);
    console.log(`\n✔ Seed complete in ${elapsed}s (seed=${seed}, now=${now.toISOString()})`);
    console.table({
      User: users,
      Vehicle: vehicles,
      "Vehicle (PENDING_REVIEW)": pendingReview,
      Reservation: reservations,
      "Reservation (COMPLETED)": completed,
      Favorite: favorites,
      AnalyticsEvent: events,
      AuditLog: audits,
    });
    console.log("Demo accounts (shared password: %s)", DEMO_PASSWORD);
    console.table(
      Object.values(DEMO_ACCOUNTS).map((account) => ({ role: account.label, email: account.email })),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("✖ Seed failed:", error);
  process.exitCode = 1;
});
