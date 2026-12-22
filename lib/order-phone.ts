const KYRGYZ_PREFIX = "+996";

export function orderPhoneInput(input: string): string {
  const value = input.trim();
  const digits = value.replace(/\D/g, "");
  const international = value.startsWith("+") || /^(996|998)\d{9}$/.test(digits);
  if (international) {
    return `+${digits}`.replace(/^(\+(?:996|998))(?=\d)/, "$1 ");
  }
  if (!digits) return "";
  return `${KYRGYZ_PREFIX} ${digits.replace(/^0/, "")}`.trimEnd();
}

export function normalizeOrderPhone(input: string, destination: string): string | null {
  const value = input.trim();
  if (value.length > 40 || !/^\+?[\d\s()-]+$/.test(value)) return null;
  const number = orderPhoneInput(value).replaceAll(" ", "");
  if (/^\+996\d{9}$/.test(number)) return number;
  return destination === "UZ" && /^\+998\d{9}$/.test(number) ? number : null;
}
