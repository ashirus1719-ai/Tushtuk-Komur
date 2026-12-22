-- Existing sandbox attempts must stay separate from real control payments.
ALTER TABLE finik_test_payments ADD COLUMN IF NOT EXISTS production boolean NOT NULL DEFAULT false;
