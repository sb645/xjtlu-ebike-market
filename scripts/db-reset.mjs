#!/usr/bin/env node
/**
 * Cross-platform database reset (macOS / Linux / Windows, paths with spaces).
 *
 *   node scripts/db-reset.mjs
 *
 * 1. `prisma migrate reset --force --skip-seed` (drops the DB and re-applies
 *    every migration, including the hand-written partial unique index).
 *    If no `prisma/migrations` folder exists yet, falls back to
 *    `prisma db push --force-reset` so the schema can still be materialized.
 * 2. Runs the deterministic seed once (`tsx prisma/seed.ts`). Seeding is done
 *    explicitly instead of via Prisma's implicit seed hook, so it never runs twice.
 *
 * No Unix shell syntax is used; commands go through `execFileSync`.
 * On Windows `npx` is a `.cmd` shim, which Node only spawns via a shell.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";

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

function hasMigrations() {
  const dir = path.join(projectRoot, "prisma", "migrations");
  if (!existsSync(dir)) return false;
  return readdirSync(dir, { withFileTypes: true }).some((entry) => entry.isDirectory());
}

try {
  if (hasMigrations()) {
    npx(["prisma", "migrate", "reset", "--force", "--skip-seed"]);
  } else {
    console.warn(
      "\n⚠ prisma/migrations not found — using `prisma db push --force-reset`.\n" +
        "  The partial unique index on Reservation(vehicleId) WHERE status='ACCEPTED'\n" +
        "  only exists once the initial migration is created.",
    );
    npx(["prisma", "db", "push", "--force-reset", "--skip-generate"]);
  }
  npx(["tsx", path.join("prisma", "seed.ts")]);
  console.log("\n✔ Database reset and seeded.");
} catch (error) {
  console.error("\n✖ Database reset failed.", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
