"use server";

import { updateTag } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/auth";
import { FormReader, describeDatabaseError, failure, success, type ActionState } from "@/lib/admin/form";
import { sql } from "@/lib/db";
import { SITE_TAG } from "@/lib/catalog-store";
import { CONTACT_KEYS, TEXT_FIELDS, TEXT_PLACEHOLDER, phoneDigits, type TextKey } from "@/lib/site-content";

// Every key of TEXT_FIELDS belongs to exactly one group (checked in tests/site-content.test.ts).
const GROUPS: Record<string, readonly TextKey[]> = {
  home: ["hero", "heroDescription", "catalog", "fractionUseSmall", "fractionUseLarge", "sampleDescription", "formIntro"],
  export: ["exportTitle", "exportDescription", "includedStations", "border"],
};

// Saves the texts of one group. An empty field removes the owner's text and the built-in one returns.
export async function saveTexts(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const group = f.string("group");
  const keys = GROUPS[group];
  if (!keys) return failure({}, "Неизвестный раздел.");

  const values: { key: TextKey; ru: string; ky: string }[] = [];
  for (const key of keys) {
    const field = TEXT_FIELDS[key];
    const ru = f.text(`${key}.ru`, `${field.label} (рус)`, { max: field.max, multiline: field.multiline });
    const ky = f.text(`${key}.ky`, `${field.label} (кырг)`, { max: field.max, multiline: field.multiline });
    for (const [lang, value] of [["ru", ru], ["ky", ky]] as const) {
      // `{tons}` is the only placeholder, and only the export description uses it.
      const tokens = value.match(/\{[^}]*\}/g) ?? [];
      if (tokens.some((token) => token !== TEXT_PLACEHOLDER || key !== "exportDescription")) {
        f.fail(`${key}.${lang}`, `${field.label}: фигурные скобки допустимы только как {tons} в условиях экспорта.`);
      }
    }
    values.push({ key, ru, ky });
  }
  if (!f.ok) return failure(f.errors);

  try {
    await sql.transaction(
      values.map(
        ({ key, ru, ky }) => sql`
          INSERT INTO site_content (key, value_ru, value_ky) VALUES (${`text.${key}`}, ${ru}, ${ky})
          ON CONFLICT (key) DO UPDATE SET value_ru = EXCLUDED.value_ru, value_ky = EXCLUDED.value_ky, updated_at = now()`,
      ),
    );
    await audit(admin, "update", "texts", group);
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  return success("Тексты сохранены.");
}

export async function saveContacts(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const phone = f.text("phone", "Телефон", { max: 40 });
  const whatsapp = f.text("whatsapp", "WhatsApp", { max: 40 });
  const backupPhone = f.text("backupPhone", "Запасной номер", { max: 40 });
  const addressRu = f.text("addressRu", "Адрес (рус)", { max: 200 });
  const addressKy = f.text("addressKy", "Адрес (кырг)", { max: 200 });
  if (phone && !phoneDigits(phone)) f.fail("phone", "Телефон: укажите номер с кодом страны, например +996 555 123 456.");
  if (whatsapp && !phoneDigits(whatsapp)) f.fail("whatsapp", "WhatsApp: укажите номер с кодом страны, например +996 555 123 456.");
  if (backupPhone && !phoneDigits(backupPhone)) f.fail("backupPhone", "Запасной номер: укажите номер с кодом страны, например +996 555 123 456.");
  if (!f.ok) return failure(f.errors);

  try {
    await sql.transaction([
      sql`INSERT INTO site_content (key, value_ru, value_ky) VALUES (${CONTACT_KEYS.phone}, ${phone}, '')
          ON CONFLICT (key) DO UPDATE SET value_ru = EXCLUDED.value_ru, value_ky = '', updated_at = now()`,
      sql`INSERT INTO site_content (key, value_ru, value_ky) VALUES (${CONTACT_KEYS.whatsapp}, ${whatsapp}, '')
          ON CONFLICT (key) DO UPDATE SET value_ru = EXCLUDED.value_ru, value_ky = '', updated_at = now()`,
      sql`INSERT INTO site_content (key, value_ru, value_ky) VALUES (${CONTACT_KEYS.backupPhone}, ${backupPhone}, '')
          ON CONFLICT (key) DO UPDATE SET value_ru = EXCLUDED.value_ru, value_ky = '', updated_at = now()`,
      sql`INSERT INTO site_content (key, value_ru, value_ky) VALUES (${CONTACT_KEYS.address}, ${addressRu}, ${addressKy})
          ON CONFLICT (key) DO UPDATE SET value_ru = EXCLUDED.value_ru, value_ky = EXCLUDED.value_ky, updated_at = now()`,
    ]);
    await audit(admin, "update", "contacts");
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  return success("Контакты сохранены. Пустое поле не показывается на сайте.");
}
