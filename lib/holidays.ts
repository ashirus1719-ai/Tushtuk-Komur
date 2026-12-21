// Holiday themes: presets, schedule rules and Asia/Bishkek time conversion (client-safe, no I/O).

export const HOLIDAY_PRESETS = {
  "new-year": {
    label: "Новый год",
    description: "Тёплый свет гирлянды, хвоя в углах, тонкое золото и немного снега.",
    defaults: {
      title: { ru: "С Новым годом!", ky: "Жаңы жылыңыз менен!" },
      text: { ru: "Тепла и света вашему дому в наступающем году.", ky: "Жаңы жылда үйүңүзгө жылуулук жана жарык каалайбыз." },
    },
  },
} as const;

export type HolidayPreset = keyof typeof HOLIDAY_PRESETS;
export const HOLIDAY_PRESET_IDS = Object.keys(HOLIDAY_PRESETS) as HolidayPreset[];

export function isHolidayPreset(value: unknown): value is HolidayPreset {
  return typeof value === "string" && Object.hasOwn(HOLIDAY_PRESETS, value);
}

// The slice of a holiday the public site needs, already in one language.
export type ActiveHoliday = { id: number; preset: HolidayPreset; title: string; text: string };

export type HolidayWindow = { enabled: boolean; startsAt: Date; endsAt: Date };

/** On when the manual switch is on and now is inside [startsAt, endsAt). */
export function isHolidayActive(holiday: HolidayWindow, now: Date): boolean {
  return holiday.enabled && holiday.startsAt.getTime() <= now.getTime() && now.getTime() < holiday.endsAt.getTime();
}

export type HolidayState = "off" | "scheduled" | "active" | "ended";

export function holidayState(holiday: HolidayWindow, now: Date): HolidayState {
  if (!holiday.enabled) return "off";
  if (now.getTime() < holiday.startsAt.getTime()) return "scheduled";
  if (now.getTime() >= holiday.endsAt.getTime()) return "ended";
  return "active";
}

// ---- Asia/Bishkek (UTC+6 all year, no daylight saving) -------------------------------------

export const BISHKEK_TZ = "Asia/Bishkek";
const BISHKEK_OFFSET_MS = 6 * 60 * 60 * 1000;
const LOCAL_FORMAT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** "2026-12-20T00:00" typed in Bishkek time -> the UTC instant, or null if it is not a real date. */
export function bishkekLocalToDate(local: string): Date | null {
  const match = LOCAL_FORMAT.exec(local.trim());
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(asUtc);
  const roundTrips =
    check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day &&
    check.getUTCHours() === hour && check.getUTCMinutes() === minute;
  return roundTrips ? new Date(asUtc - BISHKEK_OFFSET_MS) : null;
}

/** A UTC instant -> "YYYY-MM-DDTHH:mm" in Bishkek time (the value of a datetime-local input). */
export function dateToBishkekLocal(date: Date): string {
  return new Date(date.getTime() + BISHKEK_OFFSET_MS).toISOString().slice(0, 16);
}

export function formatBishkek(date: Date): string {
  const [day, time] = dateToBishkekLocal(date).split("T");
  const [y, m, d] = day.split("-");
  return `${d}.${m}.${y} ${time}`;
}
