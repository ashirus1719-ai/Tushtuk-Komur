import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { hasAdminSchema, sql } from "./db";
import { isHolidayPreset, type ActiveHoliday } from "./holidays";
import type { Locale } from "./i18n";

export const HOLIDAY_TAG = "holidays";

// The holiday the public site wears right now, or null for the normal theme.
// "Now" is the database clock, so no timestamp is computed in render. The entry is cached
// until the next start/end, at most an hour and at least a minute, so a period opens and
// closes on time; the admin also expires it (updateTag) the moment a holiday is saved or switched off.
export async function getActiveHoliday(locale: Locale): Promise<ActiveHoliday | null> {
  "use cache";
  cacheTag(HOLIDAY_TAG);

  if (!(await hasAdminSchema())) {
    cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
    return null;
  }

  const [active, boundary] = await Promise.all([
    sql`SELECT id, preset, title_ru, title_ky, text_ru, text_ky FROM holidays
        WHERE enabled AND starts_at <= now() AND now() < ends_at
        ORDER BY starts_at DESC, id DESC LIMIT 1`,
    sql`SELECT ceil(extract(epoch FROM (min(edge) - now())))::int AS seconds FROM (
          SELECT starts_at AS edge FROM holidays WHERE enabled AND starts_at > now()
          UNION ALL
          SELECT ends_at   AS edge FROM holidays WHERE enabled AND starts_at <= now() AND ends_at > now()
        ) AS edges`,
  ]);

  const untilEdge = boundary[0]?.seconds === null || boundary[0]?.seconds === undefined ? 3600 : Number(boundary[0].seconds);
  // expire >= 5 minutes keeps the entry in the prerendered shell.
  cacheLife({ stale: 300, revalidate: Math.min(3600, Math.max(60, untilEdge)), expire: 3600 });

  const row = active[0];
  if (!row || !isHolidayPreset(row.preset)) return null;
  const ky = locale === "ky";
  return {
    id: Number(row.id),
    preset: row.preset,
    title: String(ky ? row.title_ky : row.title_ru),
    text: String(ky ? row.text_ky : row.text_ru),
  };
}
