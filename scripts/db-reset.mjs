#!/usr/bin/env node
/**
 * Cross-platform database reset (macOS / Linux / Windows, paths with spaces).
 *
 *   node scripts/db-reset.mjs
 *
 * 1. Ensures all Prisma migrations (including the partial unique index on
 *    Reservation(vehicleId) WHERE status='ACCEPTED') are deployed via
 *    `prisma migrate deploy` (safe on managed Neon Postgres without requiring
 *    DROP DATABASE privileges).
 * 2. Runs the deterministic seed (`tsx prisma/seed.ts`), which idempotently
 *    wipes and re-populates every table inside a single Serializable transaction.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";

const envPath = path.join(projectRoot, ".env");
if (!process.env.DATABASE_URL && existsSync(envPath)) {
  try {
    process.loadEnvFile?.(envPath);
  } catch {
    // Fall back to environment variables if loadEnvFile fails
  }
}

/** @param {string[]} args */
function npx(args) {
  console.log(`\n> npx ${args.join(" ")}`);
  execFileSync("npx", args, {
    cwd: projectRoot,
    stdio: "inherit",
    shell: isWindows,
    env: process.env,
  });
}

try {
  npx(["prisma", "migrate", "deploy"]);
  npx(["tsx", path.join("prisma", "seed.ts")]);
  console.log("\n✔ Database migrations deployed and seeded.");
} catch (error) {
  console.error("\n✖ Database reset failed.", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
