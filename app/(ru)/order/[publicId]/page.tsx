import OrderPage from "@/app/components/OrderPage";
import { messages } from "@/lib/i18n";

export const metadata = { title: messages.ru.orderTitle, robots: { index: false }, referrer: "no-referrer", alternates: null } as const;

export default function Page({ params }: PageProps<"/order/[publicId]">) {
  return <OrderPage params={params} locale="ru" />;
}
