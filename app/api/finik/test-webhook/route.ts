import { after, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { readFinikNotification } from "@/lib/payments/finik-notification";
import { finikAmountMinor } from "@/lib/payments/test-amount";
import { deliverTelegramTestPayments, telegramOrdersConfig } from "@/lib/telegram-orders";

export async function POST(request: Request) {
  try {
    const account = process.env.FINIK_ENV?.trim() === "prod" ? process.env.FINIK_ACCOUNT_ID?.trim() : undefined;
    const notification = await readFinikNotification(request, account, "prod");
    if (notification.response) return notification.response;
    const { paymentId, transactionId } = notification;
    const amount = finikAmountMinor(notification.amount);
    if (amount === null) return NextResponse.json({ error: "amountMismatch" }, { status: 400 });

    const telegram = telegramOrdersConfig();
    const markPaid = sql`
      UPDATE finik_test_payments SET confirmed_at = now(), transaction_id = ${transactionId}
      WHERE id = ${paymentId} AND production AND amount_minor = ${amount} AND confirmed_at IS NULL
      RETURNING id
    `;
    const [confirmed] = telegram ? await sql`
      WITH paid AS (${markPaid}), queued AS (
        INSERT INTO telegram_test_payment_notifications (payment_id, chat_id)
        SELECT paid.id, recipient.chat_id
        FROM paid JOIN finik_test_payments payment ON payment.id = paid.id
        CROSS JOIN unnest(${telegram.chatIds}::text[]) AS recipient(chat_id)
        WHERE payment.order_details IS NOT NULL
        ON CONFLICT (payment_id, chat_id) DO NOTHING
        RETURNING payment_id
      )
      SELECT paid.id, EXISTS(SELECT 1 FROM queued) AS notify FROM paid
    ` : await markPaid;
    if (confirmed) {
      if (telegram && confirmed.notify) after(async () => {
        try {
          await deliverTelegramTestPayments(telegram, paymentId);
        } catch {
          console.error("[TELEGRAM_TEST_PAYMENTS] Delivery worker failed");
        }
      });
      return NextResponse.json({ success: true });
    }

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
