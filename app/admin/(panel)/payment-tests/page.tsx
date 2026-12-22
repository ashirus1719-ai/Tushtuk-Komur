import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { sql } from "@/lib/db";
import { FINIK_TEST_PATH, finikTestProvider } from "@/lib/finik";
import { FINIK_PAYMENT_UUID } from "@/lib/payments/finik-notification";
import { MAX_TEST_AMOUNT_MINOR } from "@/lib/payments/test-amount";
import { ActionForm, Field, Submit } from "../../_components/forms";
import { createTestPayment } from "../../actions/test-payment";

export const metadata: Metadata = { title: "Контрольная оплата Finik" };

type Props = PageProps<"/admin/payment-tests">;

export default function PaymentTestsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<p className="muted">Загружаем…</p>}>
      <PaymentTests searchParams={searchParams} />
    </Suspense>
  );
}

async function PaymentTests({ searchParams }: Pick<Props, "searchParams">) {
  const admin = await requireAdmin();
  const { payment } = await searchParams;
  const provider = finikTestProvider();
  const [schema] = await sql`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'finik_test_payments' AND column_name = 'production'
    ) AS ready
  `;
  const paymentId = typeof payment === "string" && FINIK_PAYMENT_UUID.test(payment) ? payment : null;
  const [attempt] = paymentId && schema.ready ? await sql`
    SELECT id, amount_minor, payment_url, confirmed_at, expires_at <= now() AS expired
    FROM finik_test_payments WHERE id = ${paymentId} AND admin_user_id = ${admin.id} AND production
  ` : [];
  const link = provider && attempt?.payment_url && !attempt.confirmed_at && !attempt.expired
    ? provider.checkoutUrl(attempt.payment_url)
    : null;

  return (
    <>
      <h1>Контрольная оплата Finik</h1>
      <p>Деньги спишутся после подтверждения на странице Finik. В заказах покупателей эта оплата не появится.</p>
      {attempt && (
        <section className="card stack" aria-label="Проверка статуса">
          <strong>{(Number(attempt.amount_minor) / 100).toLocaleString("ru")} сом</strong>
          <p role="status">{attempt.confirmed_at ? "Оплата подтверждена Finik." : attempt.expired ? "Срок ссылки истёк." : "Ожидаем подтверждения от Finik."}</p>
          {link && (
            <div className="row">
              <a className="btn btn-primary" href={link}>Оплатить через Finik</a>
              <a className="btn btn-quiet" href={`${FINIK_TEST_PATH}?payment=${attempt.id}`}>Обновить статус</a>
            </div>
          )}
        </section>
      )}
      {!schema.ready ? (
        <p role="status" className="card">Примените миграцию 0006 для контрольных платежей.</p>
      ) : !provider ? (
        <p role="status" className="card">Боевая оплата Finik сейчас выключена.</p>
      ) : (
        <ActionForm action={createTestPayment} className="card stack">
          <input type="hidden" name="paymentId" value={randomUUID()} />
          <Field name="amount" label="Сумма, сом" type="number" inputMode="decimal" min={0.01} max={MAX_TEST_AMOUNT_MINOR / 100} step={0.01} defaultValue="10" required />
          <Submit>Получить ссылку Finik</Submit>
        </ActionForm>
      )}
    </>
  );
}
