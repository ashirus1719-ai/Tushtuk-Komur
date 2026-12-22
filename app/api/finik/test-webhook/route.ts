import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { readFinikNotification } from "@/lib/payments/finik-notification";
import { finikAmountMinor } from "@/lib/payments/test-amount";

export async function POST(request: Request) {
  try {
    const account = process.env.FINIK_ENV?.trim() === "prod" ? process.env.FINIK_ACCOUNT_ID?.trim() : undefined;
    const notification = await readFinikNotification(request, account, "prod");
    if (notification.response) return notification.response;
    const { paymentId, transactionId } = notification;
    const amount = finikAmountMinor(notification.amount);
    if (amount === null) return NextResponse.json({ error: "amountMismatch" }, { status: 400 });

    const [confirmed] = await sql`
      UPDATE finik_test_payments SET confirmed_at = now(), transaction_id = ${transactionId}
      WHERE id = ${paymentId} AND production AND amount_minor = ${amount} AND confirmed_at IS NULL
      RETURNING id
    `;
    if (confirmed) return NextResponse.json({ success: true });

    const [payment] = await sql`SELECT amount_minor, transaction_id FROM finik_test_payments WHERE id = ${paymentId} AND production`;
    if (!payment) return NextResponse.json({ error: "paymentNotFound" }, { status: 404 });
    if (payment.amount_minor !== amount) return NextResponse.json({ error: "amountMismatch" }, { status: 400 });
    if (payment.transaction_id === transactionId) return NextResponse.json({ success: true, duplicate: true });
    return NextResponse.json({ error: "paymentConflict" }, { status: 409 });
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "23505") {
      return NextResponse.json({ error: "paymentConflict" }, { status: 409 });
    }
    console.error("[FINIK_TEST_WEBHOOK]", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "serverError" }, { status: 500 });
  }
}
