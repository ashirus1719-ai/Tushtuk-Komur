import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { splitSql } from "../scripts/sql-split.mjs";

test("splitter keeps $$ bodies, quotes and comments intact", () => {
  const sql = `-- head; comment\nCREATE TABLE a (x text DEFAULT 'a;b');\n/* x; */ CREATE FUNCTION f() RETURNS trigger AS $$ BEGIN RETURN NEW; END; $$ LANGUAGE plpgsql;\nSELECT "we;ird";`;
  const parts: string[] = splitSql(sql);
  assert.equal(parts.length, 3);
  assert.match(parts[0], /'a;b'/);
  assert.match(parts[1], /RETURN NEW; END;/);
  assert.match(parts[2], /"we;ird"/);
});

test("every migration splits into statements and is idempotent in shape", () => {
  const dir = new URL("../db/migrations/", import.meta.url);
  const files = readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f) && !f.endsWith(".down.sql"));
  assert.ok(files.length >= 2);
  for (const file of files) {
    const statements: string[] = splitSql(readFileSync(new URL(file, dir), "utf8"));
    assert.ok(statements.length > 0, file);
    for (const s of statements) {
      if (/^\s*CREATE\s+TABLE/i.test(s)) assert.match(s, /IF NOT EXISTS/i, `${file}: ${s.slice(0, 60)}`);
    }
  }
});
