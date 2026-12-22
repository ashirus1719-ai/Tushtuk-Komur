export const MAX_TEST_AMOUNT_MINOR = 2_147_483_647;

export function finikAmountMinor(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const [, major, fraction = ""] = String(value).trim().match(/^(\d{1,8})(?:[.,](\d{1,2}))?$/) ?? [];
  if (!major) return null;
  const result = Number(major) * 100 + Number(fraction.padEnd(2, "0"));
  return result > 0 && result <= MAX_TEST_AMOUNT_MINOR ? result : null;
}
