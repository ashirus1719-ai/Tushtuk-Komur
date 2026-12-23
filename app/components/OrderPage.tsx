import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import SiteHeader from "./SiteHeader";
import LegalLinks from "./LegalLinks";
import PayPanel from "./PayPanel";
import MoneyAmount from "./MoneyAmount";
import { loadLabels } from "@/lib/catalog-store";
import { homePaths, messages, type Locale } from "@/lib/i18n";
import { sql } from "@/lib/db";
import { activeCheckoutProvider } from "@/lib/payments/config";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const legacyFractions: Record<string, string> = {
  DPK: "Плита крупная, 100–200 мм", DK: "Крупный, 50–100 мм", DO: "Орех, 25–50 мм",
  DM: "Мелкий, 13–25 мм", DS: "Семечко, 6–13 мм", DSH: "Штыб, 0–6 мм",
};
const legacyDestinations: Record<string, string> = { KZ: "Казахстан", TJ: "Таджикистан", CN: "Китай" };

type Row = {
  id: string;
  customer_name: string;
  fraction_code: string;
  quantity_t: string;
  destination: string;
  currency: "KGS" | "USD";
  total_kgs: number | null;
  total_usd: number | null;
  unit_price: number | null;
  fraction_label: string | null;
  status: string;
  payment_status: string;
  payment_provider: string | null;
  expired: boolean;
};

type OrderProps = { params: Promise<{ publicId: string }>; locale: Locale };

export default function OrderPage({ params, locale }: OrderProps) {
  return (
    <Suspense fallback={
      <>
        <SiteHeader locale={locale} />
        <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-6 text-seam">{messages[locale].orderLoading}</main>
      </>
    }>
      <OrderDetails params={params} locale={locale} />
    </Suspense>
  );
}

async function OrderDetails({ params, locale }: OrderProps) {
  const copy = messages[locale];
  const { publicId } = await params;
  if (!UUID.test(publicId)) notFound();
  const rows = (await sql`
    SELECT id::text, customer_name, fraction_code, quantity_t::text, destination, currency, total_kgs, total_usd,
           (to_jsonb(orders)->>'unit_price')::integer AS unit_price,
           to_jsonb(orders)->>'fraction_label' AS fraction_label,
           status, payment_status, to_jsonb(orders)->>'payment_provider' AS payment_provider,
           reservation_expires_at <= now() AS expired
    FROM orders WHERE public_id = ${publicId}
  `) as Row[];
  const order = rows[0];
  if (!order) notFound();

  // Archived or switched-off fractions and destinations still resolve; the order's own amounts are never recomputed.
  const labels = await loadLabels(locale);
  const total = order.currency === "KGS" ? order.total_kgs! : order.total_usd!;
  const paid = order.payment_status === "paid";
  const provider = order.status === "pending_payment" && order.payment_status === "pending"
    ? await activeCheckoutProvider()
    : null;
  const acceptsOnlinePayment = provider && provider.currencies.includes(order.currency) &&
    (!order.payment_provider || order.payment_provider === provider.id);
  const tons = Number(order.quantity_t).toLocaleString(locale);
  const country = labels.destinations[order.destination] ?? legacyDestinations[order.destination] ?? order.destination;
  const fractionLabel = labels.fractions[order.fraction_code] ?? order.fraction_label ?? legacyFractions[order.fraction_code] ?? order.fraction_code;

  return (
    <>
      <SiteHeader locale={locale} publicId={publicId} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-6">
        <section className="order-details p-6 sm:p-8">
          <h1 className="section-title">{copy.orderNumber} {order.id}</h1>
          <dl className="mt-5 divide-y divide-rule border-y border-rule">
            <div className="flex justify-between gap-4 py-3"><dt className="text-seam">{copy.customer}</dt><dd className="min-w-0 wrap-break-word">{order.customer_name}</dd></div>
            <div className="flex justify-between gap-4 py-3"><dt className="text-seam">{copy.fraction}</dt><dd>{fractionLabel}</dd></div>
            <div className="flex justify-between gap-4 py-3"><dt className="text-seam">{copy.quantity}</dt><dd>{tons} т</dd></div>
            <div className="flex justify-between gap-4 py-3"><dt className="text-seam">{copy.destination}</dt><dd>{country}</dd></div>
            {order.unit_price !== null && (
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-seam">{copy.unitPrice}</dt>
                <dd><MoneyAmount amount={order.unit_price} currency={order.currency} locale={locale} /></dd>
              </div>
            )}
          </dl>
          <p className="mt-5 text-seam">{copy.orderValue}</p>
          <p className="summary-price"><MoneyAmount amount={total} currency={order.currency} locale={locale} /></p>

          {paid ? (
            <p role="status" className="mt-6 rounded border border-rule bg-paper px-4 py-3 font-semibold">{copy.paymentReceived}</p>
          ) : !acceptsOnlinePayment ? (
            <p role="status" className="mt-6 font-semibold">{copy.orderReceived}</p>
          ) : order.expired ? (
            <div className="mt-6">
              <p role="status" className="font-semibold text-danger">{copy.paymentExpired}</p>
              <Link href={`${homePaths[locale]}#order`} className="mt-3 inline-block underline underline-offset-4">{copy.orderAgain}</Link>
            </div>
          ) : (
            <PayPanel publicId={publicId} locale={locale} />
          )}
        </section>
        <LegalLinks locale={locale} newTab />
      </main>
    </>
  );
}
