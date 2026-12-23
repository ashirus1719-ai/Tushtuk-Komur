import "server-only";
import { sql } from "./db";
import { formatMoney } from "./pricing";

export function telegramOrdersConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatIds = [...new Set((process.env.TELEGRAM_ORDERS_CHAT_IDS ?? "").split(",").map((value) => value.trim()).filter(Boolean))];
  if (!token || !/^\d+:[\w-]+$/.test(token) || !chatIds.length || chatIds.some((id) => !/^[1-9]\d{0,15}$/.test(id))) return null;
  return { token, chatIds };
}

export async function deliverTelegramOrders(config: NonNullable<ReturnType<typeof telegramOrdersConfig>>, orderId: string | null = null) {
  const rows = await sql`
    WITH due AS (
      SELECT order_id, chat_id FROM telegram_order_notifications
      WHERE sent_at IS NULL AND next_attempt_at <= now()
      AND chat_id = ANY(${config.chatIds}::text[])
      ${orderId ? sql`AND order_id = ${orderId}` : sql``}
      ORDER BY next_attempt_at, order_id, chat_id
      LIMIT 10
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

    let status = 0;
    let retryAfter = 0;
    let delivered = false;
    try {
      const response = await fetch(`https://api.telegram.org/bot${config.token}/sendMessage`, {
        method: "POST",
        redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: order.chat_id, text, link_preview_options: { is_disabled: true } }),
        signal: AbortSignal.timeout(5_000),
      });
      status = response.status;
      const result = await response.json();
      delivered = response.ok && result?.ok === true;
      const delay = result?.parameters?.retry_after;
      if (typeof delay === "number" && Number.isSafeInteger(delay) && delay > 0) retryAfter = delay;
    } catch {
      // Telegram's URL contains the bot token. Keep provider exceptions out of logs.
    }

    await sql`
      UPDATE telegram_order_notifications
      SET last_status = ${status},
          sent_at = CASE WHEN ${delivered} THEN now() ELSE NULL END,
          next_attempt_at = now() + make_interval(secs => ${Math.max(600, retryAfter)})
      WHERE order_id = ${order.id} AND chat_id = ${order.chat_id} AND attempts = ${order.attempts}
    `;
    if (delivered) sent++;
  }
  return { attempted: rows.length, sent };
}
