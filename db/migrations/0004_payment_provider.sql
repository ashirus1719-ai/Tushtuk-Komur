-- Bind each checkout to its provider and store that provider's transaction reference.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_provider text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_transaction_id text;

-- Earlier Finik checkout IDs did not record their environment. Preserve them for reconciliation.
UPDATE orders SET payment_provider = 'finik-legacy' WHERE payment_id IS NOT NULL AND payment_provider IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS orders_payment_provider_transaction_key
  ON orders (payment_provider, payment_transaction_id);
