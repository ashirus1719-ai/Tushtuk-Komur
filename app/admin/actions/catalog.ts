"use server";

import { updateTag } from "next/cache";
import { audit, requireAdmin } from "@/lib/admin/auth";
import { FormReader, describeDatabaseError, failure, success, type ActionState } from "@/lib/admin/form";
import { sql } from "@/lib/db";
import { SITE_TAG } from "@/lib/catalog-store";

const CODE = /^[0-9a-z][0-9a-z-]{0,15}$/;

function readFraction(f: FormReader) {
  return {
    nameRu: f.text("nameRu", "Название (рус)", { min: 1, max: 60 }),
    nameKy: f.text("nameKy", "Название (кырг)", { min: 1, max: 60 }),
    priceKgs: f.int("priceKgs", "Цена в сомах за тонну", { min: 1, max: 10_000_000 }),
    priceUsd: f.int("priceUsd", "Цена в долларах за тонну", { min: 1, max: 100_000 }),
    sortOrder: f.int("sortOrder", "Порядок", { min: 0, max: 9999 }),
    active: f.flag("active"),
    recommended: f.flag("recommended"),
  };
}

export async function createFraction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const code = f.string("code").trim().toLowerCase();
  if (!CODE.test(code)) f.fail("code", "Код: латинские буквы, цифры и дефис, до 16 знаков (например 0-50).");
  const v = readFraction(f);
  if (!f.ok) return failure(f.errors);

  try {
    const exists = await sql`SELECT 1 FROM catalog_fractions WHERE code = ${code}`;
    if (exists.length) return failure({ code: "Фракция с таким кодом уже есть." });
    const recommended = v.recommended && v.active;
    await sql.transaction([
      sql`UPDATE catalog_fractions SET recommended = false WHERE recommended AND ${recommended}`,
      sql`INSERT INTO catalog_fractions (code, sort_order, active, recommended, name_ru, name_ky, price_kgs, price_usd)
          VALUES (${code}, ${v.sortOrder}, ${v.active}, ${recommended}, ${v.nameRu}, ${v.nameKy}, ${v.priceKgs}, ${v.priceUsd})`,
    ]);
    await audit(admin, "create", "fraction", code);
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  return success(`Фракция «${v.nameRu}» добавлена.`);
}

export async function updateFraction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const code = f.string("code");
  if (!CODE.test(code)) return failure({}, "Неизвестная фракция.");
  const v = readFraction(f);
  if (!f.ok) return failure(f.errors);

  try {
    const recommended = v.recommended && v.active;
    const results = await sql.transaction([
      // The catalog must keep at least one sellable fraction.
      sql`UPDATE catalog_fractions SET recommended = false WHERE recommended AND code <> ${code} AND ${recommended}`,
      sql`UPDATE catalog_fractions SET
            name_ru = ${v.nameRu}, name_ky = ${v.nameKy}, price_kgs = ${v.priceKgs}, price_usd = ${v.priceUsd},
            sort_order = ${v.sortOrder}, active = ${v.active}, recommended = ${recommended}, updated_at = now()
          WHERE code = ${code}
            AND (${v.active} OR EXISTS (SELECT 1 FROM catalog_fractions o WHERE o.active AND o.code <> ${code}))
          RETURNING code`,
    ]);
    if (!(results[1] as unknown[]).length) {
      return failure({}, "Нельзя отключить последнюю действующую фракцию (или фракция не найдена).");
    }
    await audit(admin, "update", "fraction", code);
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  const notes = v.recommended && !v.active ? " Отключённая фракция не может быть рекомендуемой." : "";
  return success(`Фракция «${v.nameRu}» сохранена. Новые заявки считаются по новой цене; сохранённые заявки не меняются.${notes}`);
}

export async function updateDestination(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const code = f.choice("code", "Направление", ["KG", "UZ"] as const);
  const nameRu = f.text("nameRu", "Название (рус)", { min: 1, max: 60 });
  const nameKy = f.text("nameKy", "Название (кырг)", { min: 1, max: 60 });
  const termsRu = f.text("termsRu", "Условия (рус)", { min: 1, max: 120 });
  const termsKy = f.text("termsKy", "Условия (кырг)", { min: 1, max: 120 });
  const minTons = f.decimal("minTons", "Минимальная партия, тонн", { min: 0.01, max: 100_000, decimals: 2 });
  const active = f.flag("active");
  if (!f.ok) return failure(f.errors);

  try {
    const rows = await sql`
      UPDATE catalog_destinations SET
        name_ru = ${nameRu}, name_ky = ${nameKy}, terms_ru = ${termsRu}, terms_ky = ${termsKy},
        min_tons = ${minTons}, active = ${active}, updated_at = now()
      WHERE code = ${code}
        AND (${active} OR EXISTS (SELECT 1 FROM catalog_destinations o WHERE o.active AND o.code <> ${code}))
      RETURNING code`;
    if (!rows.length) return failure({}, "Нельзя отключить последнее направление.");
    await audit(admin, "update", "destination", code);
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  return success("Направление сохранено. Минимальная партия применяется на сайте и при проверке заказа на сервере.");
}

function readAssay(f: FormReader) {
  return {
    fractionCode: f.string("fractionCode").trim(),
    name: f.text("name", "Название образца", { min: 1, max: 80 }),
    ashPct: f.optionalDecimal("ashPct", "Зольность", { min: 0, max: 100, decimals: 2 }),
    moisturePct: f.optionalDecimal("moisturePct", "Влага", { min: 0, max: 100, decimals: 2 }),
    inherentMoisturePct: f.optionalDecimal("inherentMoisturePct", "Внутренняя влага", { min: 0, max: 100, decimals: 2 }),
    volatilesPct: f.optionalDecimal("volatilesPct", "Летучие вещества", { min: 0, max: 100, decimals: 2 }),
    sulfurPct: f.optionalDecimal("sulfurPct", "Сера", { min: 0, max: 100, decimals: 3 }),
    netHeat: f.optionalDecimal("netHeat", "Низшая теплота", { min: 0, max: 15000, decimals: 0 }),
    grossHeat: f.optionalDecimal("grossHeat", "Высшая теплота", { min: 0, max: 15000, decimals: 0 }),
  };
}

export async function saveAssay(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const f = new FormReader(formData);
  const id = f.id("id");
  const v = readAssay(f);
  if (v.fractionCode && !CODE.test(v.fractionCode)) f.fail("fractionCode", "Выберите фракцию из списка.");
  if (!f.ok) return failure(f.errors);
  const fractionCode = v.fractionCode || null;

  try {
    if (id === null) {
      const count = await sql`SELECT count(*)::int AS n FROM catalog_assays`;
      if (Number(count[0].n) >= 20) return failure({}, "Слишком много образцов (не более 20).");
      const rows = await sql`
        INSERT INTO catalog_assays (fraction_code, sample_name, ash_pct, moisture_pct, inherent_moisture_pct, volatiles_pct, sulfur_pct, net_heat, gross_heat, sort_order)
        VALUES (${fractionCode}, ${v.name}, ${v.ashPct}, ${v.moisturePct}, ${v.inherentMoisturePct}, ${v.volatilesPct}, ${v.sulfurPct}, ${v.netHeat}, ${v.grossHeat},
                (SELECT coalesce(max(sort_order), 0) + 10 FROM catalog_assays))
        RETURNING id`;
      await audit(admin, "create", "assay", String(rows[0].id));
    } else {
      const rows = await sql`
        UPDATE catalog_assays SET fraction_code = ${fractionCode}, sample_name = ${v.name}, ash_pct = ${v.ashPct}, moisture_pct = ${v.moisturePct},
          inherent_moisture_pct = ${v.inherentMoisturePct}, volatiles_pct = ${v.volatilesPct}, sulfur_pct = ${v.sulfurPct},
          net_heat = ${v.netHeat}, gross_heat = ${v.grossHeat}, updated_at = now()
        WHERE id = ${id} RETURNING id`;
      if (!rows.length) return failure({}, "Образец не найден.");
      await audit(admin, "update", "assay", id);
    }
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  return success("Лабораторные показатели сохранены.");
}

export async function deleteAssay(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = new FormReader(formData).id("id");
  if (id === null) return failure({}, "Образец не найден.");
  try {
    await sql`DELETE FROM catalog_assays WHERE id = ${id}`;
    await audit(admin, "delete", "assay", id);
  } catch (error) {
    return failure({}, describeDatabaseError(error));
  }
  updateTag(SITE_TAG);
  return success("Образец удалён.");
}
