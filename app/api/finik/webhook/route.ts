import { after, NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { finikPaymentProviderId } from "@/lib/finik";
import { readFinikNotification } from "@/lib/payments/finik-notification";
import { deliverTelegramOrders, telegramOrdersConfig } from "@/lib/telegram-orders";

export async function POST(request: NextRequest) {
  try {
    const notification = await readFinikNotification(request, process.env.FINIK_ACCOUNT_ID?.trim());
    if (notification.response) return notification.response;
    const { paymentId, transactionId, amount: reported } = notification;
    const paidAmount = typeof reported === "number" || typeof reported === "string" ? Number(reported) : 0;
    if (!Number.isSafeInteger(paidAmount) || paidAmount <= 0) {
      return NextResponse.json({ error: "amountMismatch" }, { status: 400 });
    }

    const telegram = telegramOrdersConfig();
    const markPaid = sql`
      UPDATE orders SET payment_status = 'paid', status = 'paid', payment_transaction_id = ${transactionId}
      WHERE payment_provider = ${finikPaymentProviderId} AND payment_id = ${paymentId} AND payment_status = 'pending'
        AND status = 'pending_payment' AND currency = 'KGS' AND total_kgs = ${paidAmount}
      RETURNING id::text AS id
    `;
    const [confirmed] = telegram ? await sql`
      WITH paid AS (${markPaid}), queued AS (
        INSERT INTO telegram_order_notifications (order_id, chat_id)
        SELECT paid.id::bigint, recipient.chat_id
        FROM paid CROSS JOIN unnest(${telegram.chatIds}::text[]) AS recipient(chat_id)
        ON CONFLICT (order_id, chat_id) DO NOTHING
      )
      SELECT id FROM paid
    ` : await markPaid;
    if (confirmed) {
      if (telegram) after(async () => {
        try {
          await deliverTelegramOrders(telegram, confirmed.id);
        } catch {
          console.error("[TELEGRAM_ORDERS] Delivery worker failed");
        }
      });
      return NextResponse.json({ success: true });
    }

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
