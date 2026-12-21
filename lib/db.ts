import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Add it to .env.local");
}

// Usage: const rows = await sql`SELECT * FROM table WHERE id = ${id}`;
export const sql = neon(process.env.DATABASE_URL);

// Migration 0002 creates the editable catalog and the admin tables in one transaction.
export async function hasAdminSchema(): Promise<boolean> {
  const [row] = await sql`SELECT to_regclass('catalog_fractions') IS NOT NULL AS ready`;
  return row.ready === true;
}
