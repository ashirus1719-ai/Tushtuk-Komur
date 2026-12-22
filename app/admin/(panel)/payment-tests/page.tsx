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

export const metadata: Metadata = { title: "Тест Finik" };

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
  const [schema] = await sql`SELECT to_regclass('finik_test_payments') IS NOT NULL AS ready`;
  const paymentId = typeof payment === "string" && FINIK_PAYMENT_UUID.test(payment) ? payment : null;
  const [attempt] = paymentId && schema.ready ? await sql`
    SELECT id, amount_minor, payment_url, confirmed_at, expires_at <= now() AS expired
    FROM finik_test_payments WHERE id = ${paymentId} AND admin_user_id = ${admin.id}
  ` : [];
  const link = provider && attempt?.payment_url && !attempt.confirmed_at && !attempt.expired
    ? provider.checkoutUrl(attempt.payment_url)
    : null;

  return (
    <>
      <h1>Тест Finik</h1>
      <p className="muted">Проверка оплаты в Finik Beta без списания денег. Открыть раздел с витрины — Ctrl+Alt+Shift+Y.</p>
      {attempt && (
        <section className="card stack" aria-label="Проверка статуса">
          <strong>{(Number(attempt.amount_minor) / 100).toLocaleString("ru")} сом</strong>
          <p role="status">{attempt.confirmed_at ? "Оплата подтверждена Finik." : attempt.expired ? "Срок ссылки истёк." : "Ожидаем подтверждения от Finik."}</p>
          {link && (
            <div className="row">
              <a className="btn btn-primary" href={link} target="_blank" rel="noreferrer">Открыть оплату Finik</a>
              <a className="btn btn-quiet" href={`${FINIK_TEST_PATH}?payment=${attempt.id}`}>Обновить статус</a>
            </div>
          )}
          {link && <p className="field-hint">Чтобы имитировать оплату, скопируйте ссылку оплаты в поле тестовой транзакции в <a href="https://www.finik.kg/documentation/web-sdk/playground/" target="_blank" rel="noreferrer">Finik Playground</a>.</p>}
        </section>
      )}
      {!schema.ready ? (
        <p role="status" className="card">Примените миграцию 0005 для тестовых платежей.</p>
      ) : !provider ? (
        <p role="status" className="card">Для теста нужны отдельные учётные данные Finik Beta. Подключение настраивается в окружении сервера.</p>
      ) : (
        <ActionForm action={createTestPayment} className="card stack">
          <input type="hidden" name="paymentId" value={randomUUID()} />
          <Field name="amount" label="Сумма, сом" type="number" inputMode="decimal" min={0.01} max={MAX_TEST_AMOUNT_MINOR / 100} step={0.01} defaultValue="10" required />
          <Submit>Создать тестовую оплату</Submit>
        </ActionForm>
      )}
    </>
  );
}
