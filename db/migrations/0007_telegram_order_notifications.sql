CREATE TABLE IF NOT EXISTS telegram_order_notifications (
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  chat_id text NOT NULL CHECK (chat_id ~ '^[1-9][0-9]{0,15}$'),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  last_status integer,
  PRIMARY KEY (order_id, chat_id)
);

CREATE INDEX IF NOT EXISTS telegram_order_notifications_due_idx
  ON telegram_order_notifications (next_attempt_at, order_id) WHERE sent_at IS NULL;
