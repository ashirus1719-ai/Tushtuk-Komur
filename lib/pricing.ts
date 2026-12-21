import { findDestination, findFraction, type Catalog, type Currency } from "./catalog";

// The persisted totals are PostgreSQL integer columns.
const MAX_TOTAL = 2_147_483_647;
const MAX_TONS = 99_999_999.99;

export type Quote =
  | { ok: true; currency: Currency; total: number; unit: number; fractionLabel: string; minTons: number }
  | { ok: false; error: "fraction" | "destination" | "quantity" | "amount" };

// The single price rule. The storefront, the order form and the server all call this with the
// catalog they hold; only the server's call (a fresh database read) decides what is charged.
export function quote(
  catalog: Pick<Catalog, "fractions" | "destinations">,
  fractionCode: string,
  destinationCode: string,
  tons: number,
): Quote {
  const fraction = findFraction(catalog, fractionCode);
  if (!fraction) return { ok: false, error: "fraction" };
  const destination = findDestination(catalog, destinationCode);
  if (!destination) return { ok: false, error: "destination" };
  if (!Number.isFinite(tons) || tons < destination.minTons || Number(tons.toFixed(2)) !== tons) {
    return { ok: false, error: "quantity" };
  }
  if (tons > MAX_TONS) return { ok: false, error: "amount" };

  const unit = destination.currency === "KGS" ? fraction.priceKgs : fraction.priceUsd;
  // Integer arithmetic on hundredths of a tonne: no floating-point drift at the .5 boundary.
  const hundredths = Math.round(tons * 100);
  const total = Math.floor((unit * hundredths + 50) / 100);
  if (total <= 0) return { ok: false, error: "quantity" };
  if (total > MAX_TOTAL) return { ok: false, error: "amount" };
  return { ok: true, currency: destination.currency, unit, total, fractionLabel: fraction.size, minTons: destination.minTons };
}

export function formatMoney(amount: number, currency: Currency, locale = "ru") {
  const n = amount.toLocaleString(locale);
  return currency === "USD" ? `$${n}` : `${n} сом`;
}
