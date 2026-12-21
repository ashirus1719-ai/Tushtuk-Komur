import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { loadOrderingCatalog } from "@/lib/catalog-store";
import { activeCheckoutProvider } from "@/lib/payments/config";
import { quote } from "@/lib/pricing";

// POST { fraction, destination, tons, name, phone, locale?, expectedUnit? } -> { publicId }
// The total is always recalculated here from the current server catalog; the browser's number
// is never used. `expectedUnit` is the per-tonne price the buyer saw: if the owner has changed
// it since, the order is refused with the fresh catalog instead of silently charging another price.
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") return NextResponse.json({ error: "fraction" }, { status: 400 });

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const fraction = typeof body.fraction === "string" ? body.fraction : "";
    const destination = typeof body.destination === "string" ? body.destination : "";
    const tons = typeof body.tons === "number" ? body.tons : Number.NaN;
    const locale = body.locale === "ky" ? "ky" : "ru";
    const expectedUnit = typeof body.expectedUnit === "number" ? body.expectedUnit : null;

    if (name.length < 2 || name.length > 80) return NextResponse.json({ error: "name" }, { status: 400 });
    const digits = phone.replace(/\D/g, "");
    if (phone.length > 40 || !/^[+\d][\d\s()+-]*$/.test(phone) || digits.length < 9 || digits.length > 15) {
      return NextResponse.json({ error: "phone" }, { status: 400 });
    }

    const { catalog, migrated } = await loadOrderingCatalog(locale);
    const q = quote(catalog, fraction, destination, tons);
    if (!q.ok) return NextResponse.json({ error: q.error }, { status: 400 });
    if (expectedUnit !== null && expectedUnit !== q.unit) {
      return NextResponse.json({ error: "priceChanged", catalog }, { status: 409 });
    }

    const acceptsOnlinePayment = (await activeCheckoutProvider())?.currencies.includes(q.currency);
    const status = acceptsOnlinePayment ? "pending_payment" : "awaiting_invoice";
    const totalKgs = q.currency === "KGS" ? q.total : null;
    const totalUsd = q.currency === "USD" ? q.total : null;

    // unit_price and fraction_label are snapshots: later catalog edits never reach this row.
    const rows = migrated ? await sql`
      INSERT INTO orders (customer_name, customer_phone, fraction_code, quantity_t, destination, currency, total_kgs, total_usd, status, unit_price, fraction_label)
      VALUES (${name}, ${phone}, ${fraction}, ${tons}, ${destination}, ${q.currency}, ${totalKgs}, ${totalUsd}, ${status}, ${q.unit}, ${q.fractionLabel})
      RETURNING public_id
    ` : await sql`
      INSERT INTO orders (customer_name, customer_phone, fraction_code, quantity_t, destination, currency, total_kgs, total_usd, status)
      SELECT ${name}, ${phone}, ${fraction}, ${tons}, ${destination}, ${q.currency}, ${totalKgs}, ${totalUsd}, ${status}
      WHERE to_regclass('catalog_fractions') IS NULL
      RETURNING public_id
    `;
    if (!rows.length) {
      const current = await loadOrderingCatalog(locale);
      return NextResponse.json({ error: "priceChanged", catalog: current.catalog }, { status: 409 });
    }
    return NextResponse.json({ publicId: rows[0].public_id as string });
  } catch (error) {
    console.error("[ORDERS_CREATE]", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
