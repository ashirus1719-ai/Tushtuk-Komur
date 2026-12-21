import OrderPage from "@/app/components/OrderPage";
import { messages } from "@/lib/i18n";

export const metadata = { title: messages.ky.orderTitle, robots: { index: false }, referrer: "no-referrer", alternates: null } as const;

export default function Page({ params }: PageProps<"/ky/order/[publicId]">) {
  return <OrderPage params={params} locale="ky" />;
}
