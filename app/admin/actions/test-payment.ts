"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { failure, FormReader, type ActionState } from "@/lib/admin/form";
import { findDestination, findFraction } from "@/lib/catalog";
import { loadOrderingCatalog } from "@/lib/catalog-store";
import { sql } from "@/lib/db";
import { FINIK_TEST_PATH, finikTestProvider } from "@/lib/finik";
import { FINIK_PAYMENT_UUID } from "@/lib/payments/finik-notification";
import { finikAmountMinor } from "@/lib/payments/test-amount";
import { normalizeOrderPhone } from "@/lib/order-phone";

export async function createTestPayment(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const provider = finikTestProvider();
  if (!provider) return failure({}, "Боевая оплата Finik для сайта сейчас выключена.");
  const paymentId = formData.get("paymentId");
  if (typeof paymentId !== "string" || !FINIK_PAYMENT_UUID.test(paymentId)) {
    return failure({}, "Обновите страницу и попробуйте снова.");
  }
  try {
    const form = new FormReader(formData);
    const { catalog } = await loadOrderingCatalog("ru");
    const fraction = findFraction(catalog, form.string("fraction"));
    const destination = findDestination(catalog, form.string("destination"));
    const name = form.text("name", "Имя", { min: 2, max: 80 });
    const phone = normalizeOrderPhone(form.string("phone"), destination?.code ?? "KG");
    const tons = form.decimal("tons", "Количество, тонн", { min: 0.01, max: 999_999, decimals: 2 });
    const amountMinor = finikAmountMinor(formData.get("amount"));
    if (!fraction) form.fail("fraction", "Выберите фракцию из списка.");
    if (!destination) form.fail("destination", "Выберите направление из списка.");
    if (!phone) form.fail("phone", "Укажите полный номер телефона для выбранного направления.");
    if (amountMinor === null) form.fail("amount", "Укажите положительную сумму с точностью до двух знаков.");
    if (!form.ok || !fraction || !destination || !phone || amountMinor === null) return failure(form.errors);

    const orderDetails = JSON.stringify({ name, phone, fraction: fraction.size, destination: `${destination.name} — ${destination.terms}`, tons });
    await sql`
      INSERT INTO finik_test_payments (id, admin_user_id, amount_minor, production, order_details)
      VALUES (${paymentId}, ${admin.id}, ${amountMinor}, TRUE, ${orderDetails}::jsonb) ON CONFLICT (id) DO NOTHING
    `;
    const [payment] = await sql`
      SELECT payment_url, extract(epoch FROM expires_at) * 1000 AS expires_at
      FROM finik_test_payments
      WHERE id = ${paymentId} AND admin_user_id = ${admin.id} AND production
        AND amount_minor = ${amountMinor} AND order_details = ${orderDetails}::jsonb AND expires_at > now()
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
