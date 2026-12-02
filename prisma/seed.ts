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

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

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
      async (tx) => {
        // Children first, parents last (FK-safe; independent of cascade rules).
        await tx.analyticsEvent.deleteMany();
        await tx.favorite.deleteMany();
        await tx.auditLog.deleteMany();
        await tx.reservation.deleteMany();
        await tx.session.deleteMany();
        await tx.uploadedImage.deleteMany();
        await tx.vehicle.deleteMany();
        await tx.user.deleteMany();

        for (const batch of chunk(dataset.users, 200)) {
          await tx.user.createMany({
            data: batch.map((user) => ({ ...user, passwordHash })),
          });
        }
        for (const batch of chunk(dataset.vehicles, 200)) {
          await tx.vehicle.createMany({ data: batch });
        }
        for (const batch of chunk(dataset.reservations, 500)) {
          await tx.reservation.createMany({ data: batch });
        }
        for (const batch of chunk(dataset.favorites, 1000)) {
          await tx.favorite.createMany({ data: batch });
        }
        for (const batch of chunk(dataset.analyticsEvents, 1500)) {
          await tx.analyticsEvent.createMany({ data: batch });
        }
        for (const batch of chunk(dataset.auditLogs, 1000)) {
          await tx.auditLog.createMany({
            data: batch.map((log) => ({
              ...log,
              metadata: log.metadata ?? Prisma.DbNull,
            })),
          });
        }
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 15_000,
        timeout: 60_000,
      },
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
