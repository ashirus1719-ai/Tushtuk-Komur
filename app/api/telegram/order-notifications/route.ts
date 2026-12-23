import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { deliverTelegramOrders, deliverTelegramTestPayments, telegramOrdersConfig } from "@/lib/telegram-orders";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const telegram = telegramOrdersConfig();
  if (!telegram) return NextResponse.json({ configured: false });
  try {
    const [orders, testPayments] = await Promise.allSettled([
      deliverTelegramOrders(telegram),
      deliverTelegramTestPayments(telegram),
    ]);
    if (orders.status === "rejected" || testPayments.status === "rejected") throw new Error();
    return NextResponse.json({ ...orders.value, testPayments: testPayments.value });
  } catch {
    console.error("[TELEGRAM_ORDERS] Retry worker failed");
    return NextResponse.json({ error: "Delivery failed" }, { status: 500 });
  }
}
