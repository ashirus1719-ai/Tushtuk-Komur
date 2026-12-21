import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FormReader } from "../lib/admin/form";
import { hashPassword, passwordProblem, verifyPassword } from "../lib/admin/password";
import { sniffImage } from "../lib/images";
import { TEXT_KEYS, phoneLink, resolveText, whatsappLink } from "../lib/site-content";

const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return new FormReader(data);
};

test("text refuses markup, control characters and overlong values", () => {
  for (const bad of ["<b>x</b>", "a\u0000b", "x".repeat(11)]) {
    const f = form({ t: bad });
    f.text("t", "Поле", { max: 10 });
    assert.equal(f.ok, false, bad);
  }
  const ok = form({ t: "  привет  " });
  assert.equal(ok.text("t", "Поле", { max: 10 }), "привет");
  assert.equal(ok.ok, true);
});

test("int and decimal validation", () => {
  const f = form({ a: "5000", b: "50.5", c: "-1", d: "1e3", e: "30,25", g: "30.123" });
  assert.equal(f.int("a", "A", { min: 1, max: 10000 }), 5000);
  f.int("c", "C", { min: 1, max: 10 });
  f.int("d", "D", { min: 1, max: 100000 });
  assert.equal(f.decimal("e", "E", { min: 0, max: 100, decimals: 2 }), 30.25);
  f.decimal("g", "G", { min: 0, max: 100, decimals: 2 });
  assert.deepEqual(Object.keys(f.errors).sort(), ["c", "d", "g"]);
});

test("choice falls back and records an error for unknown values", () => {
  const f = form({ p: "evil" });
  f.choice("p", "Пресет", ["new-year"] as const);
  assert.ok(f.errors.p);
});

test("image sniffing trusts bytes, not claims", () => {
  const pad = (...b: number[]) => new Uint8Array([...b, ...new Array(20).fill(0)]);
  assert.equal(sniffImage(pad(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "image/png");
  assert.equal(sniffImage(pad(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  const webp = pad(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50);
  assert.equal(sniffImage(webp), "image/webp");
  assert.equal(sniffImage(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>")), null);
  assert.equal(sniffImage(new Uint8Array([0xff, 0xd8, 0xff])), null);
});

test("passwords hash, verify and reject tampering", async () => {
  const hash = await hashPassword("correct horse battery");
  assert.ok(hash.startsWith("scrypt$"));
  assert.equal(await verifyPassword("correct horse battery", hash), true);
  assert.equal(await verifyPassword("wrong horse battery!", hash), false);
  assert.equal(await verifyPassword("x", "scrypt$1$1$1$a$b"), false);
  assert.equal(await verifyPassword("x", "garbage"), false);
  assert.ok(passwordProblem("short"));
  assert.ok(passwordProblem("aaaaaaaaaaaaaaaa"));
  assert.equal(passwordProblem("correct horse battery"), null);
});

test("contact links are built from digits only", () => {
  assert.deepEqual(phoneLink("+996 (700) 123-456"), { text: "+996 (700) 123-456", href: "tel:+996700123456" });
  assert.equal(whatsappLink("+996700123456")?.href, "https://wa.me/996700123456");
  for (const bad of ["javascript:alert(1)", "12", "https://evil.example", "<a>"]) {
    assert.equal(phoneLink(bad), null, bad);
  }
});

test("export text substitutes the minimum batch; empty override keeps the built-in text", () => {
  assert.match(resolveText("exportDescription", "ru", "От {tons} т, быстро", 350), /От 350 т/);
  assert.equal(resolveText("hero", "ru", "  ", 350), resolveText("hero", "ru", undefined, 350));
});

test("every editable text belongs to a form group", () => {
  const source = readFileSync(new URL("../app/admin/actions/content.ts", import.meta.url), "utf8");
  const groups = source.slice(source.indexOf("const GROUPS"), source.indexOf("};", source.indexOf("const GROUPS")));
  for (const key of TEXT_KEYS) assert.ok(groups.includes(`"${key}"`), `${key} is not editable in any group`);
});
