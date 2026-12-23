import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { sql } from "@/lib/db";
import { getCatalog } from "@/lib/catalog-store";
import { FINIK_TEST_PATH, finikTestProvider } from "@/lib/finik";
import { FINIK_PAYMENT_UUID } from "@/lib/payments/finik-notification";
import { MAX_TEST_AMOUNT_MINOR } from "@/lib/payments/test-amount";
import { telegramOrdersConfig } from "@/lib/telegram-orders";
import { ActionForm, Field, Select, Submit } from "../../_components/forms";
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
    SELECT to_regclass('telegram_test_payment_notifications') IS NOT NULL AND EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'finik_test_payments' AND column_name = 'order_details'
    ) AS ready
  `;
  const paymentId = typeof payment === "string" && FINIK_PAYMENT_UUID.test(payment) ? payment : null;
  const [attempt] = paymentId && schema.ready ? await sql`
    SELECT p.id, p.amount_minor, p.payment_url, p.confirmed_at, p.expires_at <= now() AS expired,
           (SELECT count(*) FROM telegram_test_payment_notifications n WHERE n.payment_id = p.id) AS telegram_total,
           (SELECT count(*) FROM telegram_test_payment_notifications n WHERE n.payment_id = p.id AND n.sent_at IS NOT NULL) AS telegram_sent
    FROM finik_test_payments p WHERE p.id = ${paymentId} AND p.admin_user_id = ${admin.id} AND p.production
  ` : [];
  const catalog = schema.ready && provider ? await getCatalog("ru") : null;
  const telegram = telegramOrdersConfig();
  const link = provider && attempt?.payment_url && !attempt.confirmed_at && !attempt.expired
    ? provider.checkoutUrl(attempt.payment_url)
    : null;

  return (
    <>
      <h1>Контрольная оплата Finik</h1>
      <p>Укажите тестовые данные. Сумму Finik задаёте отдельно от тоннажа. Деньги спишутся после подтверждения на странице Finik.</p>
      <p className="muted">После подтверждения Telegram пришлёт данные в подключённые чаты с пометкой «Тест». В списке заказов покупателя этот платёж не появится.</p>
      {!telegram && <p role="status" className="muted">Telegram сейчас не настроен в этом окружении.</p>}
      {attempt && (
        <section className="card stack" aria-label="Проверка статуса">
          <strong>{(Number(attempt.amount_minor) / 100).toLocaleString("ru")} сом</strong>
          <p role="status">{attempt.confirmed_at ? "Оплата подтверждена Finik." : attempt.expired ? "Срок ссылки истёк." : "Ожидаем подтверждения от Finik."}</p>
          {Number(attempt.telegram_total) > 0 && <p>Telegram: доставлено {attempt.telegram_sent} из {attempt.telegram_total}.</p>}
          {link && (
            <a className="btn btn-primary" href={link}>Оплатить через Finik</a>
          )}
          <a className="btn btn-quiet" href={`${FINIK_TEST_PATH}?payment=${attempt.id}`}>Обновить статус</a>
        </section>
      )}
      {!schema.ready ? (
        <p role="status" className="card">Примените миграцию 0008 для контрольных платежей.</p>
      ) : !provider ? (
        <p role="status" className="card">Боевая оплата Finik сейчас выключена.</p>
      ) : !catalog?.fractions.length || !catalog.destinations.length ? (
        <p role="status" className="card">Добавьте в каталог доступную фракцию и направление доставки.</p>
      ) : (
        <ActionForm action={createTestPayment} className="card stack">
          <input type="hidden" name="paymentId" value={randomUUID()} />
          <div className="row">
            <Select name="fraction" label="Фракция" options={catalog.fractions.map((item) => ({ value: item.code, label: item.size }))} />
            <Select name="destination" label="Куда везти" options={catalog.destinations.map((item) => ({ value: item.code, label: `${item.name} — ${item.terms}` }))} />
            <Field name="tons" label="Количество, тонн" type="number" inputMode="decimal" min={0.01} max={999_999} step={0.01} defaultValue="1" required />
            <Field name="amount" label="Сколько списать, сом" type="number" inputMode="decimal" min={0.01} max={MAX_TEST_AMOUNT_MINOR / 100} step={0.01} defaultValue="20" required />
            <Field name="name" label="Имя покупателя" placeholder="Тестовый покупатель" maxLength={80} required />
            <Field name="phone" label="Телефон покупателя" type="tel" inputMode="tel" placeholder="+996 555 123 456" maxLength={40} required />
          </div>
          <Submit pending="Создаём ссылку…">Получить ссылку Finik</Submit>
        </ActionForm>
      )}
    </>
  );
}
