import "server-only";
import { sql } from "../db";
import { mapAssay } from "../catalog-store";
import type { Assay } from "../catalog";
import { isHolidayPreset, type HolidayPreset } from "../holidays";
import { CONTACT_KEYS, TEXT_KEYS } from "../site-content";
import { IMAGE_SLOTS, type ImageSlot } from "../images";

// Fresh (uncached) reads for the admin pages. Callers have already passed requireAdmin().

export type AdminFraction = {
  code: string; nameRu: string; nameKy: string; priceKgs: number; priceUsd: number;
  sortOrder: number; active: boolean; recommended: boolean;
};

export async function listFractions(): Promise<AdminFraction[]> {
  const rows = await sql`
    SELECT code, name_ru, name_ky, price_kgs, price_usd, sort_order, active, recommended
    FROM catalog_fractions ORDER BY active DESC, sort_order, code`;
  return rows.map((row) => ({
    code: String(row.code), nameRu: String(row.name_ru), nameKy: String(row.name_ky),
    priceKgs: Number(row.price_kgs), priceUsd: Number(row.price_usd),
    sortOrder: Number(row.sort_order), active: Boolean(row.active), recommended: Boolean(row.recommended),
  }));
}

export type AdminDestination = {
  code: "KG" | "UZ"; currency: "KGS" | "USD"; minTons: number; active: boolean;
  nameRu: string; nameKy: string; termsRu: string; termsKy: string;
};

export async function listDestinations(): Promise<AdminDestination[]> {
  const rows = await sql`
    SELECT code, currency, min_tons::float8 AS min_tons, active, name_ru, name_ky, terms_ru, terms_ky
    FROM catalog_destinations ORDER BY sort_order, code`;
  return rows.map((row) => ({
    code: row.code as "KG" | "UZ", currency: row.currency as "KGS" | "USD", minTons: Number(row.min_tons), active: Boolean(row.active),
    nameRu: String(row.name_ru), nameKy: String(row.name_ky), termsRu: String(row.terms_ru), termsKy: String(row.terms_ky),
  }));
}

export async function listAssays(): Promise<Assay[]> {
  const rows = await sql`
    SELECT id, fraction_code, sample_name, ash_pct::float8 AS ash_pct, moisture_pct::float8 AS moisture_pct,
           inherent_moisture_pct::float8 AS inherent_moisture_pct, volatiles_pct::float8 AS volatiles_pct,
           sulfur_pct::float8 AS sulfur_pct, net_heat, gross_heat
    FROM catalog_assays ORDER BY sort_order, id`;
  return rows.map((row) => mapAssay(row as Parameters<typeof mapAssay>[0]));
}

export type AdminStation = { id: number; nameRu: string; nameKy: string; sortOrder: number; active: boolean };

export async function listStations(): Promise<AdminStation[]> {
  const rows = await sql`SELECT id, name_ru, name_ky, sort_order, active FROM export_stations ORDER BY sort_order, id`;
  return rows.map((row) => ({
    id: Number(row.id), nameRu: String(row.name_ru), nameKy: String(row.name_ky), sortOrder: Number(row.sort_order), active: Boolean(row.active),
  }));
}

export type ContentValue = { ru: string; ky: string };

/** The owner's saved texts and contacts, by key ("text.hero", "contact.phone", ...). */
export async function getContent(): Promise<Record<string, ContentValue>> {
  const rows = await sql`SELECT key, value_ru, value_ky FROM site_content`;
  const content: Record<string, ContentValue> = {};
  for (const row of rows) content[String(row.key)] = { ru: String(row.value_ru), ky: String(row.value_ky) };
  for (const key of [...TEXT_KEYS.map((name) => `text.${name}`), ...Object.values(CONTACT_KEYS)]) content[key] ??= { ru: "", ky: "" };
  return content;
}

export type AdminImage = { slot: ImageSlot; custom: boolean; version: string | null; bytes: number };

export async function listImages(): Promise<AdminImage[]> {
  const rows = await sql`
    SELECT slot, octet_length(data) AS bytes, (extract(epoch FROM updated_at) * 1000)::bigint::text AS version FROM site_images`;
  return IMAGE_SLOTS.map((slot) => {
    const row = rows.find((item) => item.slot === slot);
    return { slot, custom: Boolean(row), version: row ? String(row.version) : null, bytes: row ? Number(row.bytes) : 0 };
  });
}

export type AdminHoliday = {
  id: number; preset: HolidayPreset; name: string; titleRu: string; titleKy: string; textRu: string; textKy: string;
  startsAt: Date; endsAt: Date; enabled: boolean;
};

export async function listHolidays(): Promise<AdminHoliday[]> {
  const rows = await sql`
    SELECT id, preset, name, title_ru, title_ky, text_ru, text_ky, starts_at, ends_at, enabled
    FROM holidays ORDER BY starts_at DESC, id DESC`;
  return rows.flatMap((row) =>
    isHolidayPreset(row.preset)
      ? [{
          id: Number(row.id), preset: row.preset, name: String(row.name), titleRu: String(row.title_ru), titleKy: String(row.title_ky),
          textRu: String(row.text_ru), textKy: String(row.text_ky), startsAt: new Date(String(row.starts_at)), endsAt: new Date(String(row.ends_at)),
          enabled: Boolean(row.enabled),
        }]
      : [],
  );
}

// ---- Orders -------------------------------------------------------------------------------

export const ORDER_PAGE_SIZE = 25;
export const ORDER_STATUSES = ["awaiting_invoice", "pending_payment", "paid"] as const;
export type OrderStatusFilter = (typeof ORDER_STATUSES)[number];

export type AdminOrder = {
  id: number; publicId: string; createdAt: Date; customerName: string; customerPhone: string;
  fractionLabel: string; quantityT: number; destinationLabel: string; currency: "KGS" | "USD";
  total: number; unitPrice: number | null; status: string; paymentStatus: string;
};

export async function listOrders(options: { page: number; status: OrderStatusFilter | null }) {
  const offset = (options.page - 1) * ORDER_PAGE_SIZE;
  const status = options.status;
  const [rows, count] = await Promise.all([
    sql`
      SELECT o.id, o.public_id, o.created_at, o.customer_name, o.customer_phone,
             coalesce(f.name_ru, o.fraction_label, o.fraction_code) AS fraction_label,
             o.quantity_t::float8 AS quantity_t, coalesce(d.name_ru, o.destination) AS destination_label,
             o.currency, coalesce(o.total_kgs, o.total_usd) AS total, o.unit_price, o.status, o.payment_status
      FROM orders o
      LEFT JOIN catalog_fractions f ON f.code = o.fraction_code
      LEFT JOIN catalog_destinations d ON d.code = o.destination
      WHERE (${status}::text IS NULL OR o.status = ${status})
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT ${ORDER_PAGE_SIZE} OFFSET ${offset}`,
    sql`SELECT count(*)::int AS n FROM orders WHERE (${status}::text IS NULL OR status = ${status})`,
  ]);
  const orders: AdminOrder[] = rows.map((row) => ({
    id: Number(row.id), publicId: String(row.public_id), createdAt: new Date(String(row.created_at)),
    customerName: String(row.customer_name), customerPhone: String(row.customer_phone),
    fractionLabel: String(row.fraction_label), quantityT: Number(row.quantity_t), destinationLabel: String(row.destination_label),
    currency: row.currency === "USD" ? "USD" : "KGS", total: Number(row.total),
    unitPrice: row.unit_price === null ? null : Number(row.unit_price), status: String(row.status), paymentStatus: String(row.payment_status),
  }));
  return { orders, total: Number(count[0].n) };
}
