import "server-only";
import { sql } from "./db";
import { formatMoney } from "./pricing";

export function telegramOrdersConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatIds = [...new Set((process.env.TELEGRAM_ORDERS_CHAT_IDS ?? "").split(",").map((value) => value.trim()).filter(Boolean))];
  if (!token || !/^\d+:[\w-]+$/.test(token) || !chatIds.length || chatIds.some((id) => !/^[1-9]\d{0,15}$/.test(id))) return null;
  return { token, chatIds };
}

type TelegramOrdersConfig = NonNullable<ReturnType<typeof telegramOrdersConfig>>;

async function sendTelegramOrderMessage(token: string, chatId: string, text: string) {
  let status = 0;
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(5_000),
    });
    status = response.status;
    const result = await response.json();
    const delay = result?.parameters?.retry_after;
    const retryAfter = typeof delay === "number" && Number.isSafeInteger(delay) ? Math.max(600, delay) : 600;
    return { status, delivered: response.ok && result?.ok === true, retryAfter };
  } catch {
    // Telegram's URL contains the bot token. Keep provider exceptions out of logs.
    return { status, delivered: false, retryAfter: 600 };
  }
}

export async function deliverTelegramOrders(config: TelegramOrdersConfig, orderId: string | null = null) {
  const rows = await sql`
    WITH due AS (
      SELECT order_id, chat_id FROM telegram_order_notifications
      WHERE sent_at IS NULL AND next_attempt_at <= now()
      AND chat_id = ANY(${config.chatIds}::text[])
      ${orderId ? sql`AND order_id = ${orderId}` : sql``}
      ORDER BY next_attempt_at, order_id, chat_id
      LIMIT 5
      FOR UPDATE SKIP LOCKED
    ), claimed AS (
      UPDATE telegram_order_notifications n
      SET attempts = attempts + 1, next_attempt_at = now() + interval '5 minutes'
      FROM due WHERE n.order_id = due.order_id AND n.chat_id = due.chat_id
      RETURNING n.order_id, n.chat_id, n.attempts
    )
    SELECT o.id::text, o.quantity_t::text, o.total_kgs,
           coalesce(nullif(o.fraction_label, ''), o.fraction_code) AS fraction_label, claimed.chat_id, claimed.attempts
    FROM claimed JOIN orders o ON o.id = claimed.order_id
    ORDER BY o.id, claimed.chat_id
  `;

  let sent = 0;
  for (const order of rows) {
    const text = [
      `Заказ № ${order.id} оплачен`,
      `Фракция: ${order.fraction_label}`,
      `Объём: ${Number(order.quantity_t).toLocaleString("ru")} т`,
      `Сумма: ${formatMoney(Number(order.total_kgs), "KGS")}`,
      "Оплаченные заказы: https://tushtuk-komur.vercel.app/admin?status=paid",
    ].join("\n");

    const { status, delivered, retryAfter } = await sendTelegramOrderMessage(config.token, order.chat_id, text);

    await sql`
      UPDATE telegram_order_notifications
      SET last_status = ${status},
          sent_at = CASE WHEN ${delivered} THEN now() ELSE NULL END,
          next_attempt_at = now() + make_interval(secs => ${retryAfter})
      WHERE order_id = ${order.id} AND chat_id = ${order.chat_id} AND attempts = ${order.attempts}
    `;
    if (delivered) sent++;
  }
  return { attempted: rows.length, sent };
}

export async function deliverTelegramTestPayments(config: TelegramOrdersConfig, paymentId: string | null = null) {
  const rows = await sql`
    WITH due AS (
      SELECT payment_id, chat_id FROM telegram_test_payment_notifications
      WHERE sent_at IS NULL AND next_attempt_at <= now()
      AND chat_id = ANY(${config.chatIds}::text[])
      ${paymentId ? sql`AND payment_id = ${paymentId}` : sql``}
      ORDER BY next_attempt_at, payment_id, chat_id
      LIMIT 5
      FOR UPDATE SKIP LOCKED
    ), claimed AS (
      UPDATE telegram_test_payment_notifications n
      SET attempts = attempts + 1, next_attempt_at = now() + interval '5 minutes'
      FROM due WHERE n.payment_id = due.payment_id AND n.chat_id = due.chat_id
      RETURNING n.payment_id, n.chat_id, n.attempts
    )
    SELECT p.id::text, p.amount_minor, p.order_details, claimed.chat_id, claimed.attempts
    FROM claimed JOIN finik_test_payments p ON p.id = claimed.payment_id
    ORDER BY p.id, claimed.chat_id
  `;

  let sent = 0;
  for (const payment of rows) {
    const { name, phone, fraction, destination, tons } = payment.order_details;
    const text = [
      "ТЕСТ · Контрольная оплата Finik подтверждена",
      `Покупатель: ${name}`,
      `Телефон: ${phone}`,
      `Фракция: ${fraction}`,
      `Куда везти: ${destination}`,
      `Количество: ${Number(tons).toLocaleString("ru")} т`,
      `Списано: ${formatMoney(Number(payment.amount_minor) / 100, "KGS")}`,
      `Контрольный платёж: https://tushtuk-komur.vercel.app/admin/payment-tests?payment=${payment.id}`,
    ].join("\n");
    const { status, delivered, retryAfter } = await sendTelegramOrderMessage(config.token, payment.chat_id, text);
    await sql`
      UPDATE telegram_test_payment_notifications
      SET last_status = ${status},
          sent_at = CASE WHEN ${delivered} THEN now() ELSE NULL END,
          next_attempt_at = now() + make_interval(secs => ${retryAfter})
      WHERE payment_id = ${payment.id} AND chat_id = ${payment.chat_id} AND attempts = ${payment.attempts}
    `;
    if (delivered) sent++;
  }
  return { attempted: rows.length, sent };
}
