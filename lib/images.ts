// Image upload rules for the two photo slots (client-safe constants, server-checked bytes).

export const IMAGE_SLOTS = ["hero", "export"] as const;
export type ImageSlot = (typeof IMAGE_SLOTS)[number];
export const IMAGE_SLOT_LABELS: Record<ImageSlot, string> = { hero: "Главная: фото в первом экране", export: "Экспорт: фото раздела" };
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type ImageMime = "image/webp" | "image/jpeg" | "image/png";

export function isImageSlot(value: string): value is ImageSlot {
  return (IMAGE_SLOTS as readonly string[]).includes(value);
}

/** The real format of the bytes (never the browser's claim), or null for anything but WebP, JPEG and PNG. */
export function sniffImage(bytes: Uint8Array): ImageMime | null {
  const is = (offset: number, ...values: number[]) => values.every((value, i) => bytes[offset + i] === value);
  if (bytes.length < 16) return null;
  if (is(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (is(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (is(0, 0x52, 0x49, 0x46, 0x46) && is(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}
