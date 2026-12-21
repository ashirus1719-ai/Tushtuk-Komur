import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { finikPaymentProviderId, isFinikTimestampValid, verifyFinikWebhook } from "@/lib/finik";

type WebhookPayload = {
  transactionId?: string;
  status?: string;
  amount?: number | string;
  fields?: { paymentId?: string; amount?: number | string };
  data?: { accountId?: string };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const account = process.env.FINIK_ACCOUNT_ID?.trim();
    if (!account) return NextResponse.json({ error: "paymentsDisabled" }, { status: 503 });
    const signature = request.headers.get("signature");
    const timestamp = request.headers.get("x-api-timestamp");
    const host = request.headers.get("host");
    if (!signature || !timestamp || !host || !isFinikTimestampValid(timestamp)) {
      return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
    }

    const body = await request.json().catch(() => null) as WebhookPayload | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
    }
    const signedHeaders: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      if (key.toLowerCase().startsWith("x-api-")) signedHeaders[key] = value;
    });
    const url = new URL(request.url);
    if (!verifyFinikWebhook({
      signature,
      timestamp,
      host,
      headers: signedHeaders,
      body: body as Record<string, unknown>,
      path: url.pathname,
      queryStringParameters: Object.fromEntries(url.searchParams.entries()),
    })) return NextResponse.json({ error: "invalidSignature" }, { status: 401 });

    const paymentId = body.fields?.paymentId;
    const transactionId = body.transactionId;
    const status = typeof body.status === "string" ? body.status.toLowerCase() : "";
    if (status !== "success" && status !== "succeeded") return NextResponse.json({ success: true, ignored: true });
    if (typeof paymentId !== "string" || !UUID.test(paymentId) ||
        typeof transactionId !== "string" || transactionId.length < 1 || transactionId.length > 200) {
      return NextResponse.json({ error: "missingPaymentData" }, { status: 400 });
    }
    if (body.data?.accountId !== undefined && body.data.accountId !== account) {
      return NextResponse.json({ error: "invalidAccount" }, { status: 400 });
    }

    const reported = body.amount ?? body.fields?.amount;
    const paidAmount = typeof reported === "number" || typeof reported === "string" ? Number(reported) : 0;
    if (!Number.isSafeInteger(paidAmount) || paidAmount <= 0) {
      return NextResponse.json({ error: "amountMismatch" }, { status: 400 });
    }

    const [confirmed] = await sql`
      UPDATE orders SET payment_status = 'paid', status = 'paid', payment_transaction_id = ${transactionId}
      WHERE payment_provider = ${finikPaymentProviderId} AND payment_id = ${paymentId} AND payment_status = 'pending'
        AND status = 'pending_payment' AND currency = 'KGS' AND total_kgs = ${paidAmount}
      RETURNING id
    `;
    if (confirmed) return NextResponse.json({ success: true });

    const [order] = await sql`
      SELECT total_kgs, currency, payment_status, payment_transaction_id
      FROM orders WHERE payment_provider = ${finikPaymentProviderId} AND payment_id = ${paymentId}
    `;
    if (!order) return NextResponse.json({ error: "paymentNotFound" }, { status: 404 });
    if (order.currency !== "KGS" || Number(order.total_kgs) !== paidAmount) {
      return NextResponse.json({ error: "amountMismatch" }, { status: 400 });
    }
    if (order.payment_status === "paid" && (order.payment_transaction_id === transactionId || order.payment_transaction_id === null)) {
      return NextResponse.json({ success: true, duplicate: true });
    }
    return NextResponse.json({ error: "paymentConflict" }, { status: 409 });
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === "23505") return NextResponse.json({ error: "paymentConflict" }, { status: 409 });
    console.error("[FINIK_WEBHOOK]", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
