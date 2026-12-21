-- 0001: baseline orders table (identical to db/schema.sql; a no-op on a database that already has it).
-- Orders for the coal shop. Domestic orders are in KGS, export orders in USD.
CREATE TABLE IF NOT EXISTS orders (
  id                     bigserial PRIMARY KEY,
  public_id              uuid        NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  customer_name          text        NOT NULL,
  customer_phone         text        NOT NULL,
  fraction_code          text        NOT NULL,
  quantity_t             numeric(10,2) NOT NULL CHECK (quantity_t > 0),
  destination            text        NOT NULL DEFAULT 'KG',
  currency               text        NOT NULL DEFAULT 'KGS',
  total_kgs              integer,
  total_usd              integer,
  status                 text        NOT NULL DEFAULT 'pending_payment',
  payment_status         text        NOT NULL DEFAULT 'pending',
  payment_id             text        UNIQUE,
  payment_url            text,
  reservation_expires_at timestamptz NOT NULL DEFAULT now() + interval '30 minutes',
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_total_matches_currency CHECK (
    (currency = 'KGS' AND total_kgs > 0) OR (currency = 'USD' AND total_usd > 0)
  )
);
