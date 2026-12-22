import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { finikPaymentProviderId } from "@/lib/finik";
import { readFinikNotification } from "@/lib/payments/finik-notification";

export async function POST(request: NextRequest) {
  try {
    const notification = await readFinikNotification(request, process.env.FINIK_ACCOUNT_ID?.trim());
    if (notification.response) return notification.response;
    const { paymentId, transactionId, amount: reported } = notification;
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
