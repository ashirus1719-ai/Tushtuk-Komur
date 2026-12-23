ALTER TABLE finik_test_payments ADD COLUMN IF NOT EXISTS order_details jsonb;

CREATE TABLE IF NOT EXISTS telegram_test_payment_notifications (
  payment_id uuid NOT NULL REFERENCES finik_test_payments(id) ON DELETE CASCADE,
  chat_id text NOT NULL CHECK (chat_id ~ '^[1-9][0-9]{0,15}$'),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  last_status integer,
  PRIMARY KEY (payment_id, chat_id)
);

CREATE INDEX IF NOT EXISTS telegram_test_payment_notifications_due_idx
  ON telegram_test_payment_notifications (next_attempt_at, payment_id) WHERE sent_at IS NULL;
