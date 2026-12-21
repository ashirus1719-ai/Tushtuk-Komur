import { formatMoney } from "@/lib/pricing";
import type { Locale } from "@/lib/i18n";

export default function MoneyAmount({ amount, currency, locale }: { amount: number; currency: "KGS" | "USD"; locale: Locale }) {
  if (currency === "USD") return <span className="money-amount">{formatMoney(amount, currency, locale)}</span>;

  return (
    <span className="money-amount">
      {amount.toLocaleString(locale)} <span className="money-currency">сом</span>
    </span>
  );
}
