"use server";

import { updateTag } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/auth";
import { FormReader, describeDatabaseError, failure, success, type ActionState } from "@/lib/admin/form";
import { sql } from "@/lib/db";
import { SITE_TAG } from "@/lib/catalog-store";

const MAX_STATIONS = 30;

function readStation(f: FormReader) {
  const nameRu = f.text("nameRu", "Название (рус)", { min: 1, max: 60 });
  // Station names are proper nouns; an empty Kyrgyz field reuses the Russian one.
  const nameKy = f.text("nameKy", "Название (кырг)", { max: 60 }) || nameRu;
  return { nameRu, nameKy, sortOrder: f.int("sortOrder", "Порядок", { min: 0, max: 9999 }), active: f.flag("active") };
}

export async function createStation(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const v = readStation(f);
  if (!f.ok) return failure(f.errors);
  try {
    const count = await sql`SELECT count(*)::int AS n FROM export_stations`;
    if (Number(count[0].n) >= MAX_STATIONS) return failure({}, `Слишком много станций (не более ${MAX_STATIONS}).`);
    const rows = await sql`
      INSERT INTO export_stations (name_ru, name_ky, sort_order, active) VALUES (${v.nameRu}, ${v.nameKy}, ${v.sortOrder}, ${v.active})
      RETURNING id`;
    await audit(admin, "create", "station", String(rows[0].id));
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  return success(`Станция «${v.nameRu}» добавлена.`);
}

export async function updateStation(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const id = f.id("id");
  const v = readStation(f);
  if (id === null) return failure({}, "Станция не найдена.");
  if (!f.ok) return failure(f.errors);
  try {
    const rows = await sql`
      UPDATE export_stations SET name_ru = ${v.nameRu}, name_ky = ${v.nameKy}, sort_order = ${v.sortOrder}, active = ${v.active}
      WHERE id = ${id} RETURNING id`;
    if (!rows.length) return failure({}, "Станция не найдена.");
    await audit(admin, "update", "station", id);
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  return success("Станция сохранена.");
}

export async function deleteStation(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = new FormReader(formData).id("id");
  if (id === null) return failure({}, "Станция не найдена.");
  try {
    await sql`DELETE FROM export_stations WHERE id = ${id}`;
    await audit(admin, "delete", "station", id);
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  return success("Станция удалена.");
}
