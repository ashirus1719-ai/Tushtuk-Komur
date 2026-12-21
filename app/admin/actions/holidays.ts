"use server";

import { updateTag } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/auth";
import { FormReader, describeDatabaseError, failure, success, type ActionState } from "@/lib/admin/form";
import { sql } from "@/lib/db";
import { HOLIDAY_TAG } from "@/lib/holidays-store";
import { HOLIDAY_PRESET_IDS, bishkekLocalToDate } from "@/lib/holidays";

const MAX_DAYS = 120;
const MAX_HOLIDAYS = 50;

function readHoliday(f: FormReader) {
  const preset = f.choice("preset", "Пресет", HOLIDAY_PRESET_IDS);
  const name = f.text("name", "Название события", { min: 1, max: 80 });
  const titleRu = f.text("titleRu", "Заголовок (рус)", { min: 1, max: 100 });
  const titleKy = f.text("titleKy", "Заголовок (кырг)", { min: 1, max: 100 });
  const textRu = f.text("textRu", "Текст (рус)", { max: 240 });
  const textKy = f.text("textKy", "Текст (кырг)", { max: 240 });
  const enabled = f.flag("enabled");

  // The owner types Asia/Bishkek wall-clock time; it is converted here, not in the browser.
  const startsAt = bishkekLocalToDate(f.string("startsAt"));
  const endsAt = bishkekLocalToDate(f.string("endsAt"));
  if (!startsAt) f.fail("startsAt", "Начало: укажите дату и время.");
  if (!endsAt) f.fail("endsAt", "Окончание: укажите дату и время.");
  if (startsAt && endsAt) {
    if (endsAt <= startsAt) f.fail("endsAt", "Окончание должно быть позже начала.");
    else if (endsAt.getTime() - startsAt.getTime() > MAX_DAYS * 86_400_000) f.fail("endsAt", `Период не длиннее ${MAX_DAYS} дней.`);
  }
  return { preset, name, titleRu, titleKy, textRu, textKy, enabled, startsAt, endsAt };
}

export async function saveHoliday(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const id = f.id("id");
  const v = readHoliday(f);
  if (!f.ok || !v.startsAt || !v.endsAt) return failure(f.errors);

  try {
    if (id === null) {
      const count = await sql`SELECT count(*)::int AS n FROM holidays`;
      if (Number(count[0].n) >= MAX_HOLIDAYS) return failure({}, "Слишком много событий. Удалите старые.");
      const rows = await sql`
        INSERT INTO holidays (preset, name, title_ru, title_ky, text_ru, text_ky, starts_at, ends_at, enabled)
        VALUES (${v.preset}, ${v.name}, ${v.titleRu}, ${v.titleKy}, ${v.textRu}, ${v.textKy}, ${v.startsAt.toISOString()}, ${v.endsAt.toISOString()}, ${v.enabled})
        RETURNING id`;
      await audit(admin, "create", "holiday", String(rows[0].id));
    } else {
      const rows = await sql`
        UPDATE holidays SET preset = ${v.preset}, name = ${v.name}, title_ru = ${v.titleRu}, title_ky = ${v.titleKy},
          text_ru = ${v.textRu}, text_ky = ${v.textKy}, starts_at = ${v.startsAt.toISOString()}, ends_at = ${v.endsAt.toISOString()},
          enabled = ${v.enabled}, updated_at = now()
        WHERE id = ${id} RETURNING id`;
      if (!rows.length) return failure({}, "Событие не найдено.");
      await audit(admin, "update", "holiday", id);
    }
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(HOLIDAY_TAG);
  return success("Событие сохранено.");
}

// The manual switch: off = the normal theme, whatever the period says.
export async function setHolidayEnabled(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const id = f.id("id");
  const enabled = f.string("enabled") === "true";
  if (id === null) return failure({}, "Событие не найдено.");
  try {
    const rows = await sql`UPDATE holidays SET enabled = ${enabled}, updated_at = now() WHERE id = ${id} RETURNING id`;
    if (!rows.length) return failure({}, "Событие не найдено.");
    await audit(admin, enabled ? "enable" : "disable", "holiday", id);
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(HOLIDAY_TAG);
  return success(enabled ? "Событие включено." : "Событие выключено. Сайт вернулся к обычной теме.");
}

export async function deleteHoliday(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = new FormReader(formData).id("id");
  if (id === null) return failure({}, "Событие не найдено.");
  try {
    await sql`DELETE FROM holidays WHERE id = ${id}`;
    await audit(admin, "delete", "holiday", id);
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(HOLIDAY_TAG);
  return success("Событие удалено.");
}
