// Applies db/migrations/*.sql (not *.down.sql) in order, each in one transaction, and records
// them in schema_migrations. Safe to re-run. By default it only PRINTS what it would do.
//
//   npm run db:migrate              show the target database and the pending migrations
//   npm run db:migrate -- --yes     apply them
//
// DATABASE_URL comes from .env.local (see package.json). Credentials are never printed.
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import { splitSql } from "./sql-split.mjs";

const migrations = new URL("../db/migrations/", import.meta.url);

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Run through `npm run db:migrate` so .env.local is loaded.");
    process.exitCode = 1;
    return;
  }
  const target = new URL(url);
  console.log(`Database: ${target.hostname}${target.pathname}`);

  const sql = neon(url);
  const files = (await readdir(fileURLToPath(migrations)))
    .filter((name) => /^\d{4}_.+\.sql$/.test(name) && !name.endsWith(".down.sql"))
    .sort();

  const [tracking] = await sql`SELECT to_regclass('schema_migrations') IS NOT NULL AS ready`;
  const applied = new Set(tracking.ready ? (await sql`SELECT name FROM schema_migrations`).map((row) => row.name) : []);
  const pending = files.filter((name) => !applied.has(name));

  if (pending.length === 0) {
    console.log("Nothing to apply: the database is up to date.");
    return;
  }
  console.log(`Pending: ${pending.join(", ")}`);
  if (!process.argv.includes("--yes")) {
    console.log("Dry run. Re-run with `-- --yes` to apply.");
    return;
  }

  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
  for (const name of pending) {
    const statements = splitSql(await readFile(new URL(name, migrations), "utf8"));
    await sql.transaction([
      ...statements.map((statement) => sql.query(statement)),
      sql.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]),
    ]);
    console.log(`Applied ${name} (${statements.length} statements).`);
  }
}

// No process.exit(): let the event loop drain so pending connections close cleanly.
await main();
