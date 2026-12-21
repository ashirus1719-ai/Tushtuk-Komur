import "server-only";
import { sql } from "../db";
import { finikProvider } from "../finik";
import type { CheckoutProvider } from "./provider";

export async function activeCheckoutProvider(): Promise<CheckoutProvider | null> {
  if (process.env.PAYMENTS_ENABLED !== "true" || process.env.PAYMENT_PROVIDER !== "finik") return null;
  const provider = finikProvider();
  if (!provider) return null;
  const [row] = await sql`SELECT to_regclass('orders_payment_provider_transaction_key') IS NOT NULL AS ready`;
  return row?.ready ? provider : null;
}
