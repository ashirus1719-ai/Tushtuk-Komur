-- 0002: owner admin, editable catalog / site content, holiday themes.
--
-- Additive and idempotent: it only creates new tables, adds two nullable columns to `orders`
-- and one trigger. It never rewrites existing orders. Apply it with `npm run db:migrate`
-- (see docs/ADMIN.md) BEFORE deploying the code that reads these tables.
-- Rollback (destructive, manual): db/migrations/0002_admin_catalog_holidays.down.sql

-- ---------------------------------------------------------------------------------------
-- Admin accounts, sessions, throttling, audit
-- ---------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_users (
  id                  bigserial PRIMARY KEY,
  login               text        NOT NULL CHECK (login ~ '^[a-z0-9._@-]{3,64}$'),
  password_hash       text        NOT NULL,
  role                text        NOT NULL DEFAULT 'owner' CHECK (role IN ('owner')),
  disabled            boolean     NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now(),
  password_changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_login_key ON admin_users (login);

-- Only the SHA-256 of the cookie token is stored, so a database leak does not yield live sessions.
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash   text        PRIMARY KEY,
  user_id      bigint      NOT NULL REFERENCES admin_users (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS admin_sessions_user_idx ON admin_sessions (user_id);
CREATE INDEX IF NOT EXISTS admin_sessions_expires_idx ON admin_sessions (expires_at);

-- Failed sign-in attempts only; the scope is `user:<login>` or `ip:<sha256 prefix>`.
CREATE TABLE IF NOT EXISTS admin_login_attempts (
  id           bigserial   PRIMARY KEY,
  scope        text        NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_login_attempts_scope_idx ON admin_login_attempts (scope, attempted_at DESC);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id         bigserial   PRIMARY KEY,
  user_id    bigint      REFERENCES admin_users (id) ON DELETE SET NULL,
  action     text        NOT NULL,
  entity     text        NOT NULL,
  entity_id  text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_audit_log_created_idx ON admin_audit_log (created_at DESC);

-- ---------------------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------------------
-- Fractions are archived (active = false), never deleted: old orders keep resolving their label.
CREATE TABLE IF NOT EXISTS catalog_fractions (
  code        text        PRIMARY KEY CHECK (code ~ '^[0-9a-z][0-9a-z-]{0,15}$'),
  sort_order  integer     NOT NULL DEFAULT 0,
  active      boolean     NOT NULL DEFAULT true,
  recommended boolean     NOT NULL DEFAULT false,
  name_ru     text        NOT NULL CHECK (char_length(name_ru) BETWEEN 1 AND 60),
  name_ky     text        NOT NULL CHECK (char_length(name_ky) BETWEEN 1 AND 60),
  price_kgs   integer     NOT NULL CHECK (price_kgs BETWEEN 1 AND 10000000),
  price_usd   integer     NOT NULL CHECK (price_usd BETWEEN 1 AND 100000),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT catalog_recommended_is_active CHECK (NOT recommended OR active)
);
CREATE UNIQUE INDEX IF NOT EXISTS catalog_one_recommended ON catalog_fractions ((true)) WHERE recommended;

-- Exactly two destinations exist today; new ones are added by a migration, not from the admin.
CREATE TABLE IF NOT EXISTS catalog_destinations (
  code       text          PRIMARY KEY CHECK (code IN ('KG', 'UZ')),
  currency   text          NOT NULL CHECK (currency IN ('KGS', 'USD')),
  min_tons   numeric(10,2) NOT NULL CHECK (min_tons > 0 AND min_tons <= 100000),
  active     boolean       NOT NULL DEFAULT true,
  sort_order integer       NOT NULL DEFAULT 0,
  name_ru    text          NOT NULL CHECK (char_length(name_ru) BETWEEN 1 AND 60),
  name_ky    text          NOT NULL CHECK (char_length(name_ky) BETWEEN 1 AND 60),
  terms_ru   text          NOT NULL CHECK (char_length(terms_ru) BETWEEN 1 AND 120),
  terms_ky   text          NOT NULL CHECK (char_length(terms_ky) BETWEEN 1 AND 120),
  updated_at timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT catalog_destination_currency CHECK (
    (code = 'KG' AND currency = 'KGS') OR (code = 'UZ' AND currency = 'USD')
  )
);

-- Laboratory values. fraction_code NULL = a general sample, as the site shows today.
CREATE TABLE IF NOT EXISTS catalog_assays (
  id                  bigserial    PRIMARY KEY,
  fraction_code       text         REFERENCES catalog_fractions (code) ON UPDATE CASCADE ON DELETE SET NULL,
  sample_name         text         NOT NULL CHECK (char_length(sample_name) BETWEEN 1 AND 80),
  ash_pct             numeric(5,2) CHECK (ash_pct BETWEEN 0 AND 100),
  moisture_pct        numeric(5,2) CHECK (moisture_pct BETWEEN 0 AND 100),
  inherent_moisture_pct numeric(5,2) CHECK (inherent_moisture_pct BETWEEN 0 AND 100),
  volatiles_pct       numeric(5,2) CHECK (volatiles_pct BETWEEN 0 AND 100),
  sulfur_pct          numeric(5,3) CHECK (sulfur_pct BETWEEN 0 AND 100),
  net_heat            integer      CHECK (net_heat BETWEEN 0 AND 15000),
  gross_heat          integer      CHECK (gross_heat BETWEEN 0 AND 15000),
  sort_order          integer      NOT NULL DEFAULT 0,
  updated_at          timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS export_stations (
  id         bigserial   PRIMARY KEY,
  name_ru    text        NOT NULL CHECK (char_length(name_ru) BETWEEN 1 AND 60),
  name_ky    text        NOT NULL CHECK (char_length(name_ky) BETWEEN 1 AND 60),
  sort_order integer     NOT NULL DEFAULT 0,
  active     boolean     NOT NULL DEFAULT true
);

-- Plain text only. An empty value means "use the built-in default" (texts) or "do not show" (contacts).
CREATE TABLE IF NOT EXISTS site_content (
  key        text        PRIMARY KEY CHECK (key ~ '^[a-z][a-z0-9_.]{0,63}$'),
  value_ru   text        NOT NULL DEFAULT '' CHECK (char_length(value_ru) <= 1000),
  value_ky   text        NOT NULL DEFAULT '' CHECK (char_length(value_ky) <= 1000),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Replacement pictures for the two photo slots. Raster formats only; the bytes are verified by the app.
CREATE TABLE IF NOT EXISTS site_images (
  slot       text        PRIMARY KEY CHECK (slot IN ('hero', 'export')),
  mime       text        NOT NULL CHECK (mime IN ('image/webp', 'image/jpeg', 'image/png')),
  data       bytea       NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 2097152),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------------------
-- Holidays
-- ---------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS holidays (
  id         bigserial   PRIMARY KEY,
  preset     text        NOT NULL CHECK (preset IN ('new-year')),
  name       text        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  title_ru   text        NOT NULL CHECK (char_length(title_ru) BETWEEN 1 AND 100),
  title_ky   text        NOT NULL CHECK (char_length(title_ky) BETWEEN 1 AND 100),
  text_ru    text        NOT NULL DEFAULT '' CHECK (char_length(text_ru) <= 240),
  text_ky    text        NOT NULL DEFAULT '' CHECK (char_length(text_ky) <= 240),
  starts_at  timestamptz NOT NULL,
  ends_at    timestamptz NOT NULL,
  enabled    boolean     NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT holidays_period CHECK (ends_at > starts_at AND ends_at - starts_at <= interval '120 days')
);
CREATE INDEX IF NOT EXISTS holidays_period_idx ON holidays (starts_at, ends_at);

-- ---------------------------------------------------------------------------------------
-- Orders keep their own amounts
-- ---------------------------------------------------------------------------------------
-- New orders store the unit price and the label they were sold under. Older rows stay NULL.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS unit_price     integer CHECK (unit_price > 0);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fraction_label text;
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at DESC, id DESC);

-- Catalog edits must never rewrite a saved order. This makes that a database guarantee.
CREATE OR REPLACE FUNCTION orders_keep_amounts() RETURNS trigger AS $$
BEGIN
  IF NEW.currency   IS DISTINCT FROM OLD.currency
     OR NEW.total_kgs  IS DISTINCT FROM OLD.total_kgs
     OR NEW.total_usd  IS DISTINCT FROM OLD.total_usd
     OR NEW.quantity_t IS DISTINCT FROM OLD.quantity_t
     OR NEW.fraction_code IS DISTINCT FROM OLD.fraction_code
     OR NEW.destination   IS DISTINCT FROM OLD.destination
     OR (OLD.unit_price IS NOT NULL AND NEW.unit_price IS DISTINCT FROM OLD.unit_price) THEN
    RAISE EXCEPTION 'orders: amounts, quantity and fraction of a saved order are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS orders_keep_amounts ON orders;
CREATE TRIGGER orders_keep_amounts BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_keep_amounts();

-- ---------------------------------------------------------------------------------------
-- Seed: the values the site uses today (customer's figures of 18 December).
-- ON CONFLICT DO NOTHING: re-running never overwrites what the owner has edited.
-- ---------------------------------------------------------------------------------------
INSERT INTO catalog_fractions (code, sort_order, active, recommended, name_ru, name_ky, price_kgs, price_usd) VALUES
  ('0-50',  10, true, false, '0–50 мм',  '0–50 мм',  5000, 60),
  ('0-300', 20, true, false, '0–300 мм', '0–300 мм', 6000, 75)
ON CONFLICT (code) DO NOTHING;

INSERT INTO catalog_destinations (code, currency, min_tons, active, sort_order, name_ru, name_ky, terms_ru, terms_ky) VALUES
  ('KG', 'KGS', 30,  true, 10, 'Кыргызстан', 'Кыргызстан', 'С доставкой', 'Жеткирүү менен'),
  ('UZ', 'USD', 350, true, 20, 'Узбекистан', 'Өзбекстан',  'DAF до границы', 'Чек арага чейин (DAF)')
ON CONFLICT (code) DO NOTHING;

INSERT INTO catalog_assays (sample_name, ash_pct, moisture_pct, inherent_moisture_pct, volatiles_pct, sulfur_pct, net_heat, gross_heat, sort_order)
SELECT 'Белолма', 9, 5.6, 1.14, 26.78, 0.971, 6332, 7185, 10
WHERE NOT EXISTS (SELECT 1 FROM catalog_assays);

INSERT INTO export_stations (name_ru, name_ky, sort_order)
SELECT v.name, v.name, v.ord
FROM (VALUES ('Кызыл-Кыя', 10), ('Кара-Суу', 20), ('Кашкар-Кыштак', 30), ('Джалал-Абад', 40), ('Таш-Кумыр', 50)) AS v(name, ord)
WHERE NOT EXISTS (SELECT 1 FROM export_stations);

-- Contacts are pending from the customer, so they start empty and are not shown on the site.
INSERT INTO site_content (key) VALUES
  ('contact.phone'), ('contact.whatsapp'), ('contact.address')
ON CONFLICT (key) DO NOTHING;

-- The first holiday is a draft (enabled = false): nothing changes on the site until the owner switches it on.
-- 2026-12-20 00:00 .. 2027-01-11 00:00 in Asia/Bishkek (UTC+6, no daylight saving).
INSERT INTO holidays (preset, name, title_ru, title_ky, text_ru, text_ky, starts_at, ends_at, enabled)
SELECT 'new-year', 'Новый год 2027', 'С Новым годом!', 'Жаңы жылыңыз менен!',
       'Тепла и света вашему дому в наступающем году.', 'Жаңы жылда үйүңүзгө жылуулук жана жарык каалайбыз.',
       '2026-12-19 18:00:00+00', '2027-01-10 18:00:00+00', false
WHERE NOT EXISTS (SELECT 1 FROM holidays);
