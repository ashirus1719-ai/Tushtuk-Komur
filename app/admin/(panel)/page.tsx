import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/auth";
import { ORDER_PAGE_SIZE, ORDER_STATUSES, listOrders, type OrderStatusFilter } from "@/lib/admin/data";
import { formatBishkek } from "@/lib/holidays";
import { formatMoney } from "@/lib/pricing";

export const metadata: Metadata = { title: "Заявки" };

const STATUS_LABELS: Record<string, string> = {
  awaiting_invoice: "Ждёт согласования",
  pending_payment: "Ждёт оплаты",
  paid: "Оплачена",
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function OrdersPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="muted">Загружаем заявки…</p>}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}

function href(page: number, status: OrderStatusFilter | null) {
  const query = new URLSearchParams();
  if (status) query.set("status", status);
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `/admin?${text}` : "/admin";
}

async function Orders({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const status = ORDER_STATUSES.find((item) => item === first(params.status)) ?? null;
  const page = Math.min(10_000, Math.max(1, Math.floor(Number(first(params.page))) || 1));
  const { orders, total } = await listOrders({ page, status });
  const pages = Math.max(1, Math.ceil(total / ORDER_PAGE_SIZE));

  return (
    <>
      <h1>Заявки</h1>
      <p className="muted">
        Суммы сохранены в момент заявки и не меняются при правке цен. Сегодняшний курс и цены каталога на них не влияют.
      </p>

      <nav className="chips" aria-label="Фильтр по статусу">
        <Link href={href(1, null)} aria-current={status === null ? "true" : undefined}>Все</Link>
        {ORDER_STATUSES.map((item) => (
          <Link key={item} href={href(1, item)} aria-current={status === item ? "true" : undefined}>{STATUS_LABELS[item]}</Link>
        ))}
      </nav>

      <p className="muted">Найдено: {total}</p>
      {orders.length === 0 ? (
        <p className="card">Заявок пока нет.</p>
      ) : (
        <div className="table-wrap">
          <table className="orders">
            <thead>
              <tr>
                <th>№ и дата</th><th>Покупатель</th><th>Фракция и объём</th><th>Направление</th><th>Цена за тонну</th><th>Сумма</th><th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const unit = order.unitPrice ?? Math.round(order.total / order.quantityT);
                return (
                  <tr key={order.id}>
                    <td data-label="№ и дата">
                      <strong>№ {order.id}</strong>
                      <br /><span className="muted">{formatBishkek(order.createdAt)}</span>
                    </td>
                    <td data-label="Покупатель">
                      {order.customerName}
                      <br /><a href={`tel:${order.customerPhone.replace(/[^\d+]/g, "")}`}>{order.customerPhone}</a>
                    </td>
                    <td data-label="Фракция и объём">{order.fractionLabel}<br /><span className="muted">{order.quantityT.toLocaleString("ru")} т</span></td>
                    <td data-label="Направление">{order.destinationLabel}</td>
                    <td data-label="Цена за тонну">{order.unitPrice === null ? "≈ " : ""}{formatMoney(unit, order.currency)}</td>
                    <td data-label="Сумма"><strong>{formatMoney(order.total, order.currency)}</strong></td>
                    <td data-label="Статус">
                      <span className={`badge badge-${order.paymentStatus === "paid" ? "ok" : "wait"}`}>{STATUS_LABELS[order.status] ?? order.status}</span>
                      <br /><a href={`/order/${order.publicId}`} target="_blank" rel="noreferrer">Открыть страницу заказа</a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav className="pager" aria-label="Страницы">
          {page > 1 ? <Link href={href(page - 1, status)}>← Новее</Link> : <span />}
          <span className="muted">Страница {page} из {pages}</span>
          {page < pages ? <Link href={href(page + 1, status)}>Старее →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
