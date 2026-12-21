import { messages, type Locale } from "./i18n";

// Editable page texts. Built-in text lives in lib/i18n.ts; the owner's value (when not empty) replaces it.
export const TEXT_FIELDS = {
  hero: { label: "Заголовок главной", max: 120, multiline: false },
  heroDescription: { label: "Подзаголовок главной", max: 300, multiline: true },
  catalog: { label: "Заголовок раздела «Фракции»", max: 120, multiline: false },
  fractionUseSmall: { label: "Применение фракции 0–50 мм", max: 200, multiline: false },
  fractionUseLarge: { label: "Применение фракции 0–300 мм", max: 200, multiline: false },
  sampleDescription: { label: "Пояснение под лабораторными показателями", max: 300, multiline: true },
  exportTitle: { label: "Заголовок раздела экспорта", max: 120, multiline: false },
  exportDescription: { label: "Условия экспорта (вставка {tons} подставит минимальную партию)", max: 300, multiline: true },
  includedStations: { label: "Доставка, включённая в цену", max: 300, multiline: true },
  border: { label: "Станция назначения, погранпереход и сроки", max: 300, multiline: true },
  formIntro: { label: "Текст над формой заказа", max: 300, multiline: true },
} as const;

export type TextKey = keyof typeof TEXT_FIELDS;
export const TEXT_KEYS = Object.keys(TEXT_FIELDS) as TextKey[];
export const TEXT_PLACEHOLDER = "{tons}";

export function defaultText(key: TextKey, locale: Locale): string {
  const copy = messages[locale];
  if (key === "exportDescription") return copy.exportDescription(TEXT_PLACEHOLDER as unknown as number);
  return copy[key];
}

// `override` is the owner's text for this language; empty means "use the built-in one".
export function resolveText(key: TextKey, locale: Locale, override: string | undefined, exportMinTons: number): string {
  const text = override?.trim() ? override.trim() : defaultText(key, locale);
  return key === "exportDescription" ? text.replaceAll(TEXT_PLACEHOLDER, String(exportMinTons)) : text;
}

// ---- Public contacts ------------------------------------------------------------------

export const CONTACT_KEYS = { phone: "contact.phone", whatsapp: "contact.whatsapp", backupPhone: "contact.backup_phone", address: "contact.address" } as const;

export const DEFAULT_CONTACTS = {
  phone: "+996 554 24 14 81",
  whatsapp: "+996 554 24 14 81",
  backupPhone: "+996 506 24 14 81",
} as const;

const PHONE_SHAPE = /^[+\d][\d\s()+-]*$/;

/** Digits of a phone number written with a country code, or null if it is not one (9–15 digits). */
export function phoneDigits(input: string): string | null {
  const value = input.trim();
  if (!PHONE_SHAPE.test(value)) return null;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15 ? digits : null;
}

export type ContactLink = { text: string; href: string };

// Links are built here from digits only, so no owner-typed URL ever reaches an href.
export function phoneLink(value: string): ContactLink | null {
  const digits = phoneDigits(value);
  return digits ? { text: value.trim(), href: `tel:+${digits}` } : null;
}

export function whatsappLink(value: string): ContactLink | null {
  const digits = phoneDigits(value);
  return digits ? { text: value.trim(), href: `https://wa.me/${digits}` } : null;
}
