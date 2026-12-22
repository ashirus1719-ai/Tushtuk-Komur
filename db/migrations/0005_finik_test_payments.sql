CREATE TABLE IF NOT EXISTS finik_test_payments (
  id uuid PRIMARY KEY,
  admin_user_id bigint NOT NULL REFERENCES admin_users(id),
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  payment_url text,
  transaction_id text UNIQUE,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 minutes'
);
