import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { Currency } from "../catalog";
import { sql } from "../db";
import { activeCheckoutProvider } from "./config";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const unavailable = () => NextResponse.json({ error: "paymentUnavailable" }, { status: 409 });

export async function openCheckout(request: Request, requiredProvider?: string) {
  try {
    const provider = await activeCheckoutProvider();
    if (!provider || (requiredProvider && process.env.PAYMENT_PROVIDER !== requiredProvider)) {
      return NextResponse.json({ error: "paymentsDisabled" }, { status: 503 });
    }

    const body = await request.json().catch(() => null);
    const publicId: unknown = body?.publicId;
    if (typeof publicId !== "string" || !UUID.test(publicId)) {
      return NextResponse.json({ error: "required" }, { status: 400 });
    }
    const locale = body?.locale === "ky" ? "ky" : "ru";

    // Claim one stable ID, including under concurrent clicks or an uncertain provider response.
    const [order] = await sql`
      UPDATE orders
        SET payment_id = coalesce(payment_id, ${randomUUID()}),
            payment_provider = ${provider.id}
      WHERE public_id = ${publicId} AND status = 'pending_payment' AND payment_status = 'pending'
        AND reservation_expires_at > now() AND currency = ANY(${provider.currencies})
        AND (payment_provider = ${provider.id} OR (payment_provider IS NULL AND payment_id IS NULL))
      RETURNING currency, CASE currency WHEN 'KGS' THEN total_kgs ELSE total_usd END AS total, payment_id, payment_url,
                extract(epoch FROM reservation_expires_at) * 1000 AS expires_at
    `;
    if (!order) {
      const [current] = await sql`SELECT payment_status FROM orders WHERE public_id = ${publicId}`;
      if (!current) return NextResponse.json({ error: "notFound" }, { status: 404 });
      return current.payment_status === "paid" ? NextResponse.json({ paid: true }) : unavailable();
    }
    if (order.payment_url) return NextResponse.json({ paymentUrl: provider.checkoutUrl(order.payment_url) });

    const paymentId = String(order.payment_id);
    const currency = order.currency as Currency;
    const amount = Number(order.total);
    const expiresAt = Math.trunc(Number(order.expires_at));
    if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(expiresAt)) return unavailable();

    const paymentUrl = await provider.createCheckout({ paymentId, orderId: publicId, currency, amountMinor: amount * 100, locale, expiresAt });
    const [saved] = await sql`
      UPDATE orders SET payment_url = coalesce(payment_url, ${paymentUrl})
      WHERE public_id = ${publicId} AND payment_status = 'pending' AND status = 'pending_payment'
        AND payment_provider = ${provider.id} AND payment_id = ${paymentId} AND reservation_expires_at > now()
      RETURNING payment_url
    `;
    if (saved) return NextResponse.json({ paymentUrl: provider.checkoutUrl(saved.payment_url) });
    const [current] = await sql`SELECT payment_status FROM orders WHERE public_id = ${publicId}`;
    return current?.payment_status === "paid" ? NextResponse.json({ paid: true }) : unavailable();
  } catch (error) {
    console.error("[CHECKOUT]", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "paymentFailed" }, { status: 502 });
  }
}
