-- Initialize the customer-confirmed business contacts. Keep anything the owner already edited.
INSERT INTO site_content (key, value_ru) VALUES
  ('contact.phone', '+996 554 24 14 81'),
  ('contact.whatsapp', '+996 554 24 14 81'),
  ('contact.backup_phone', '+996 506 24 14 81')
ON CONFLICT (key) DO UPDATE
SET value_ru = EXCLUDED.value_ru, updated_at = now()
WHERE site_content.value_ru = '' AND site_content.value_ky = ''
  AND site_content.updated_at = (
    SELECT applied_at FROM schema_migrations WHERE name = '0002_admin_catalog_holidays.sql'
  );
