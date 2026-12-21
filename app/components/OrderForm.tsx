import OrderFormClient from "./OrderFormClient";
import { getCatalog } from "@/lib/catalog-store";
import type { Locale } from "@/lib/i18n";

// Server side of the order form: hands the owner-edited catalog to the client form.
// Home.tsx already renders this inside <Suspense>, so the database read streams in.
export default async function OrderForm({ locale }: { locale: Locale }) {
  const catalog = await getCatalog(locale);
  return <OrderFormClient locale={locale} catalog={catalog} />;
}
