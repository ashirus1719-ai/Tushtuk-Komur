import assert from "node:assert/strict";
import { test } from "node:test";
import type { Catalog } from "../lib/catalog";
import { quote } from "../lib/pricing";

const catalog: Pick<Catalog, "fractions" | "destinations"> = {
  fractions: [
    { code: "0-50", size: "0–50 мм", priceKgs: 5000, priceUsd: 60, recommended: false },
    { code: "0-300", size: "0–300 мм", priceKgs: 6000, priceUsd: 75, recommended: true },
  ],
  destinations: [
    { code: "KG", name: "Кыргызстан", currency: "KGS", minTons: 30, terms: "" },
    { code: "UZ", name: "Узбекистан", currency: "USD", minTons: 350, terms: "" },
  ],
} as never;

test("domestic order is priced in KGS from the catalog", () => {
  const q = quote(catalog, "0-50", "KG", 30);
  assert.deepEqual(q.ok && { total: q.total, unit: q.unit, currency: q.currency }, { total: 150000, unit: 5000, currency: "KGS" });
});

test("export order is priced in USD", () => {
  const q = quote(catalog, "0-300", "UZ", 350);
  assert.ok(q.ok && q.total === 26250 && q.currency === "USD");
});

test("a price change is applied identically on the next quote", () => {
  const changed = { ...catalog, fractions: catalog.fractions.map((f) => (f.code === "0-50" ? { ...f, priceKgs: 5500 } : f)) };
  const q = quote(changed, "0-50", "KG", 30);
  assert.ok(q.ok && q.total === 165000 && q.unit === 5500);
});

test("fractions of a tonne are rounded in integer arithmetic", () => {
  const q = quote(catalog, "0-50", "KG", 30.01);
  assert.ok(q.ok && q.total === 150050);
  const half = quote({ ...catalog, fractions: [{ ...catalog.fractions[0], priceKgs: 1 }] }, "0-50", "KG", 30.5);
  assert.ok(half.ok && half.total === 31);
});

test("rejects unknown codes, small batches and bad quantities", () => {
  assert.deepEqual(quote(catalog, "x", "KG", 30), { ok: false, error: "fraction" });
  assert.deepEqual(quote(catalog, "0-50", "KZ", 30), { ok: false, error: "destination" });
  assert.deepEqual(quote(catalog, "0-50", "KG", 29.99), { ok: false, error: "quantity" });
  assert.deepEqual(quote(catalog, "0-50", "UZ", 349), { ok: false, error: "quantity" });
  assert.deepEqual(quote(catalog, "0-50", "KG", Number.NaN), { ok: false, error: "quantity" });
  assert.deepEqual(quote(catalog, "0-50", "KG", 30.123), { ok: false, error: "quantity" });
});

test("a total beyond the integer column is refused", () => {
  const huge = { ...catalog, fractions: [{ ...catalog.fractions[0], priceKgs: 999_999_999 }] };
  assert.deepEqual(quote(huge, "0-50", "KG", 30), { ok: false, error: "amount" });
});

test("a quote must fit both order storage fields and produce a positive total", () => {
  const small = {
    fractions: [{ ...catalog.fractions[0], priceKgs: 1 }],
    destinations: [{ ...catalog.destinations[0], minTons: 0.01 }],
  };
  assert.deepEqual(quote(small, "0-50", "KG", 100_000_000), { ok: false, error: "amount" });
  assert.deepEqual(quote(small, "0-50", "KG", 0.01), { ok: false, error: "quantity" });
});
