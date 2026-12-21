// Catalog types shared by the storefront, the order form and the server (client-safe, no I/O).
// The live catalog is edited in /admin and read through lib/catalog-store.ts.

export type Currency = "KGS" | "USD";
export type DestinationCode = "KG" | "UZ";

// One fraction, already resolved to a language. Prices are whole numbers per tonne.
export type CatalogFraction = {
  code: string;
  size: string;
  priceKgs: number;
  priceUsd: number;
  recommended: boolean;
};

export type CatalogDestination = {
  code: DestinationCode;
  currency: Currency;
  minTons: number;
  name: string;
  terms: string;
};

// What the order form and the server both price against.
export type Catalog = {
  fractions: CatalogFraction[];
  destinations: CatalogDestination[];
};

export type Assay = {
  id: number;
  fractionCode: string | null;
  name: string;
  ashPct: number | null;
  moisturePct: number | null;
  inherentMoisturePct: number | null;
  volatilesPct: number | null;
  sulfurPct: number | null;
  netHeat: number | null;
  grossHeat: number | null;
};

export function findFraction(catalog: Pick<Catalog, "fractions">, code: string) {
  return catalog.fractions.find((fraction) => fraction.code === code);
}

export function findDestination(catalog: Pick<Catalog, "destinations">, code: string) {
  return catalog.destinations.find((destination) => destination.code === code);
}

// ---------------------------------------------------------------------------------------
// The customer's catalog before migration 0002. These values also seed new catalog tables.
// ---------------------------------------------------------------------------------------

export const FRACTIONS = [
  { code: "0-50", size: "0–50 мм", priceKgs: 5000, priceUsd: 60 },
  { code: "0-300", size: "0–300 мм", priceKgs: 6000, priceUsd: 75 },
] as const;

export const DESTINATIONS = [
  { code: "KG", currency: "KGS", minTons: 30 },
  { code: "UZ", currency: "USD", minTons: 350 },
] as const;

/** @deprecated Seed data only. */
export const [DOMESTIC, EXPORT] = DESTINATIONS;

export const EXPORT_STATIONS = ["Кызыл-Кыя", "Кара-Суу", "Кашкар-Кыштак", "Джалал-Абад", "Таш-Кумыр"];

export const ASSAY_SAMPLE = {
  name: "Белолма",
  moisturePct: 5.6,
  inherentMoisturePct: 1.14,
  ashPct: 9,
  volatilesPct: 26.78,
  sulfurPct: 0.971,
  netHeat: 6332,
  grossHeat: 7185,
};
