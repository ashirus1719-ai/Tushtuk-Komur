import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { hasAdminSchema, sql } from "./db";
import { ASSAY_SAMPLE, DESTINATIONS, EXPORT_STATIONS, FRACTIONS, type Assay, type Catalog, type CatalogDestination, type CatalogFraction, type DestinationCode } from "./catalog";
import { messages, type Locale } from "./i18n";
import { CONTACT_KEYS, DEFAULT_CONTACTS, TEXT_KEYS, phoneLink, resolveText, whatsappLink, type ContactLink, type TextKey } from "./site-content";

// Read side of the owner-edited catalog and site content.
// Order pricing checks the schema and, once migrated, reads the catalog without caching.
// getCatalog() / getSiteData() are the cached copies the storefront renders.
// The admin calls updateTag("site") after every change, so an edit shows up at once.

export const SITE_TAG = "site";

type FractionRow = { code: string; name_ru: string; name_ky: string; price_kgs: number; price_usd: number; recommended: boolean };
type DestinationRow = {
  code: DestinationCode; currency: "KGS" | "USD"; min_tons: number;
  name_ru: string; name_ky: string; terms_ru: string; terms_ky: string;
};

function mapCatalog(fractions: FractionRow[], destinations: DestinationRow[], locale: Locale): Catalog {
  const ky = locale === "ky";
  return {
    fractions: fractions.map((row): CatalogFraction => ({
      code: row.code, size: ky ? row.name_ky : row.name_ru, priceKgs: Number(row.price_kgs), priceUsd: Number(row.price_usd),
      recommended: row.recommended,
    })),
    destinations: destinations.map((row): CatalogDestination => ({
      code: row.code, currency: row.currency, minTons: Number(row.min_tons),
      name: ky ? row.name_ky : row.name_ru, terms: ky ? row.terms_ky : row.terms_ru,
    })),
  };
}

function builtInCatalog(locale: Locale): Catalog {
  return {
    fractions: FRACTIONS.map((fraction) => ({ ...fraction, recommended: false })),
    destinations: DESTINATIONS.map((destination) => ({ ...destination, ...messages[locale].destinations[destination.code] })),
  };
}

async function loadCatalog(locale: Locale): Promise<Catalog> {
  const [fractions, destinations] = await Promise.all([
    sql`SELECT code, name_ru, name_ky, price_kgs, price_usd, recommended
        FROM catalog_fractions WHERE active ORDER BY sort_order, code`,
    sql`SELECT code, currency, min_tons::float8 AS min_tons, name_ru, name_ky, terms_ru, terms_ky
        FROM catalog_destinations WHERE active ORDER BY sort_order, code`,
  ]);
  return mapCatalog(fractions as FractionRow[], destinations as DestinationRow[], locale);
}

export async function loadOrderingCatalog(locale: Locale) {
  const migrated = await hasAdminSchema();
  const catalog = migrated ? await loadCatalog(locale) : builtInCatalog(locale);
  return { catalog, migrated };
}

export async function getCatalog(locale: Locale): Promise<Catalog> {
  "use cache";
  cacheTag(SITE_TAG);
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  return (await loadOrderingCatalog(locale)).catalog;
}

/** Labels for saved orders: archived and switched-off entries still resolve. */
export async function loadLabels(locale: Locale) {
  if (!(await hasAdminSchema())) {
    const catalog = builtInCatalog(locale);
    return {
      fractions: Object.fromEntries(catalog.fractions.map(({ code, size }) => [code, size])),
      destinations: Object.fromEntries(catalog.destinations.map(({ code, name }) => [code, name])),
    };
  }
  const [fractions, destinations] = await Promise.all([
    sql`SELECT code, name_ru, name_ky FROM catalog_fractions`,
    sql`SELECT code, name_ru, name_ky FROM catalog_destinations`,
  ]);
  const column = locale === "ky" ? "name_ky" : "name_ru";
  const toMap = (rows: Record<string, unknown>[]) => Object.fromEntries(rows.map((row) => [String(row.code), String(row[column])]));
  return { fractions: toMap(fractions), destinations: toMap(destinations) };
}

// ---- Whole-site data for the storefront ------------------------------------------------

export type SiteData = {
  catalog: Catalog;
  /** The fraction the owner marked "recommended", or null. */
  recommended: CatalogFraction | null;
  assays: Assay[];
  /** The sample to show: the recommended fraction's own, else a general one, else the first. */
  primaryAssay: Assay | null;
  texts: Record<TextKey, string>;
  exportStations: string[];
  contacts: { phone: ContactLink | null; whatsapp: ContactLink | null; backupPhone: ContactLink | null; address: string | null };
  /** Image URLs: the owner's upload when there is one, else the bundled photo. */
  images: { hero: string; export: string };
};

export const DEFAULT_IMAGES = { hero: "/alay-morning.webp", export: "/export-pass.webp" } as const;

type AssayRow = {
  id: number | string; fraction_code: string | null; sample_name: string;
  ash_pct: number | null; moisture_pct: number | null; inherent_moisture_pct: number | null; volatiles_pct: number | null;
  sulfur_pct: number | null; net_heat: number | null; gross_heat: number | null;
};

const num = (value: number | null) => (value === null || value === undefined ? null : Number(value));

export function mapAssay(row: AssayRow): Assay {
  return {
    id: Number(row.id), fractionCode: row.fraction_code, name: row.sample_name,
    ashPct: num(row.ash_pct), moisturePct: num(row.moisture_pct), inherentMoisturePct: num(row.inherent_moisture_pct),
    volatilesPct: num(row.volatiles_pct), sulfurPct: num(row.sulfur_pct), netHeat: num(row.net_heat), grossHeat: num(row.gross_heat),
  };
}

async function loadSiteData(locale: Locale): Promise<SiteData> {
  if (!(await hasAdminSchema())) {
    const assay: Assay = { ...ASSAY_SAMPLE, id: 0, fractionCode: null };
    return {
      catalog: builtInCatalog(locale),
      recommended: null,
      assays: [assay],
      primaryAssay: assay,
      texts: resolveTexts(locale, DESTINATIONS[1].minTons),
      exportStations: EXPORT_STATIONS,
      contacts: {
        phone: phoneLink(DEFAULT_CONTACTS.phone),
        whatsapp: whatsappLink(DEFAULT_CONTACTS.whatsapp),
        backupPhone: phoneLink(DEFAULT_CONTACTS.backupPhone),
        address: null,
      },
      images: DEFAULT_IMAGES,
    };
  }
  const [catalog, assayRows, stationRows, contentRows, imageRows] = await Promise.all([
    loadCatalog(locale),
    sql`SELECT id, fraction_code, sample_name, ash_pct::float8 AS ash_pct, moisture_pct::float8 AS moisture_pct,
               inherent_moisture_pct::float8 AS inherent_moisture_pct, volatiles_pct::float8 AS volatiles_pct,
               sulfur_pct::float8 AS sulfur_pct, net_heat, gross_heat
        FROM catalog_assays ORDER BY sort_order, id`,
    sql`SELECT name_ru, name_ky FROM export_stations WHERE active ORDER BY sort_order, id`,
    sql`SELECT key, value_ru, value_ky FROM site_content`,
    sql`SELECT slot, (extract(epoch FROM updated_at) * 1000)::bigint::text AS version FROM site_images`,
  ]);

  const content = new Map(contentRows.map((row) => [String(row.key), row]));
  const value = (key: string) => String(content.get(key)?.[locale === "ky" ? "value_ky" : "value_ru"] ?? "").trim();

  const exportMinTons = catalog.destinations.find((destination) => destination.code === "UZ")?.minTons ?? 0;
  const texts = resolveTexts(locale, exportMinTons, value);

  const assays = (assayRows as AssayRow[]).map(mapAssay);
  const recommended = catalog.fractions.find((fraction) => fraction.recommended) ?? null;
  const primaryAssay =
    (recommended && assays.find((assay) => assay.fractionCode === recommended.code)) ||
    assays.find((assay) => assay.fractionCode === null) ||
    assays[0] ||
    null;

  const imageVersion = new Map(imageRows.map((row) => [String(row.slot), String(row.version)]));
  const image = (slot: "hero" | "export") => (imageVersion.has(slot) ? `/media/${slot}/${imageVersion.get(slot)}` : DEFAULT_IMAGES[slot]);

  // Phone numbers do not depend on the language; they are stored once, in the Russian column.
  const shared = (key: keyof typeof DEFAULT_CONTACTS) =>
    String(content.get(CONTACT_KEYS[key])?.value_ru ?? DEFAULT_CONTACTS[key]).trim();
  const address = value(CONTACT_KEYS.address);

  return {
    catalog,
    recommended,
    assays,
    primaryAssay,
    texts,
    exportStations: stationRows.map((row) => String(locale === "ky" ? row.name_ky : row.name_ru)),
    contacts: {
      phone: phoneLink(shared("phone")),
      whatsapp: whatsappLink(shared("whatsapp")),
      backupPhone: phoneLink(shared("backupPhone")),
      address: address || null,
    },
    images: { hero: image("hero"), export: image("export") },
  };
}

function resolveTexts(locale: Locale, exportMinTons: number, value?: (key: string) => string): SiteData["texts"] {
  return Object.fromEntries(
    TEXT_KEYS.map((key) => [key, resolveText(key, locale, value?.(`text.${key}`), exportMinTons)]),
  ) as SiteData["texts"];
}

export async function getSiteData(locale: Locale): Promise<SiteData> {
  "use cache";
  cacheTag(SITE_TAG);
  // stale >= 300 keeps this in the route's App Shell (shorter would make Home wait outside Suspense).
  // It only governs the browser's client-side navigation cache: a fresh page load, the server
  // and the order check always see the owner's change within `revalidate` or at once (updateTag).
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  return loadSiteData(locale);
}
