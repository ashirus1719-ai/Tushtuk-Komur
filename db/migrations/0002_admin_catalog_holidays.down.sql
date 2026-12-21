-- Manual rollback of 0002. DESTRUCTIVE: removes the owner's catalog edits, content, images,
-- holidays, admin accounts and sessions. Orders themselves are not deleted.
-- Run only after deploying code that no longer reads these tables.

DROP TRIGGER IF EXISTS orders_keep_amounts ON orders;
DROP FUNCTION IF EXISTS orders_keep_amounts();
DROP INDEX IF EXISTS orders_created_idx;
ALTER TABLE orders DROP COLUMN IF EXISTS fraction_label;
ALTER TABLE orders DROP COLUMN IF EXISTS unit_price;

DROP TABLE IF EXISTS holidays;
DROP TABLE IF EXISTS site_images;
DROP TABLE IF EXISTS site_content;
DROP TABLE IF EXISTS export_stations;
DROP TABLE IF EXISTS catalog_assays;
DROP TABLE IF EXISTS catalog_destinations;
DROP TABLE IF EXISTS catalog_fractions;
DROP TABLE IF EXISTS admin_audit_log;
DROP TABLE IF EXISTS admin_login_attempts;
DROP TABLE IF EXISTS admin_sessions;
DROP TABLE IF EXISTS admin_users;

DELETE FROM schema_migrations WHERE name = '0002_admin_catalog_holidays.sql';
