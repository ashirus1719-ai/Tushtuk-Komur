"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { failure, type ActionState } from "@/lib/admin/form";
import { sql } from "@/lib/db";
import { FINIK_TEST_PATH, finikTestProvider } from "@/lib/finik";
import { FINIK_PAYMENT_UUID } from "@/lib/payments/finik-notification";
import { finikAmountMinor } from "@/lib/payments/test-amount";

export async function createTestPayment(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const provider = finikTestProvider();
  if (!provider) return failure({}, "Боевая оплата Finik для сайта сейчас выключена.");
  const paymentId = formData.get("paymentId");
  if (typeof paymentId !== "string" || !FINIK_PAYMENT_UUID.test(paymentId)) {
    return failure({}, "Обновите страницу и попробуйте снова.");
  }
  const amountMinor = finikAmountMinor(formData.get("amount"));
  if (amountMinor === null) return failure({ amount: "Укажите положительную сумму с точностью до двух знаков." });

  try {
    await sql`
      INSERT INTO finik_test_payments (id, admin_user_id, amount_minor, production)
      VALUES (${paymentId}, ${admin.id}, ${amountMinor}, TRUE) ON CONFLICT (id) DO NOTHING
    `;
    const [payment] = await sql`
      SELECT payment_url, extract(epoch FROM expires_at) * 1000 AS expires_at
      FROM finik_test_payments
      WHERE id = ${paymentId} AND admin_user_id = ${admin.id} AND production
        AND amount_minor = ${amountMinor} AND expires_at > now()
    `;
    if (!payment) return failure({}, "Обновите страницу, чтобы создать новый контрольный платёж.");
    if (!payment.payment_url) {
      const paymentUrl = await provider.createCheckout({
        orderId: paymentId, paymentId, amountMinor, currency: "KGS", locale: "ru",
        expiresAt: Math.trunc(Number(payment.expires_at)),
      });
      await sql`
        UPDATE finik_test_payments SET payment_url = coalesce(payment_url, ${paymentUrl})
        WHERE id = ${paymentId} AND admin_user_id = ${admin.id} AND production
      `;
    }
  } catch (error) {
    console.error("[FINIK_TEST_CHECKOUT]", error instanceof Error ? error.name : "Unknown error");
    return failure({}, "Не удалось получить ссылку Finik. Повторите попытку.");
  }

  redirect(`${FINIK_TEST_PATH}?payment=${paymentId}`);
}
