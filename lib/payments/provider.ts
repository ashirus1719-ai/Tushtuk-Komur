import type { Currency } from "../catalog";
import type { Locale } from "../i18n";

export type CheckoutRequest = {
  paymentId: string;
  orderId: string;
  currency: Currency;
  amountMinor: number;
  locale: Locale;
  expiresAt: number;
};

export type CheckoutProvider = {
  id: string;
  currencies: readonly Currency[];
  createCheckout(input: CheckoutRequest): Promise<string>;
  checkoutUrl(value: string): string;
};

export function validateCheckoutUrl(value: string, origin: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.origin !== origin || url.username || url.password) {
    throw new Error("Unexpected checkout URL");
  }
  return url.toString();
}
