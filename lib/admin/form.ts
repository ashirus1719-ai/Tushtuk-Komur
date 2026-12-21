// Server-side reading and validation of admin form fields. Everything the owner types is plain
// text or a number; there is no way to submit markup, styles, scripts or URLs through these helpers.

export type FormErrors = Record<string, string>;

// What an admin form action returns to useActionState.
export type ActionState = { status: "idle" | "ok" | "error"; message?: string; errors?: FormErrors; nonce?: number };
export const IDLE: ActionState = { status: "idle" };

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029]/;

export class FormReader {
  readonly errors: FormErrors = {};
  constructor(private readonly data: FormData) {}

  get ok() {
    return Object.keys(this.errors).length === 0;
  }

  fail(name: string, message: string) {
    this.errors[name] ??= message;
  }

  private raw(name: string): string {
    const value = this.data.get(name);
    return typeof value === "string" ? value : "";
  }

  /** Plain text, trimmed. Angle brackets are refused so nothing can pass for markup. */
  text(name: string, label: string, options: { min?: number; max: number; multiline?: boolean }): string {
    let value = this.raw(name).replace(/\r\n?/g, "\n").trim();
    if (!options.multiline) value = value.replace(/\s*\n\s*/g, " ");
    const { min = 0, max } = options;
    const length = [...value].length;
    if (CONTROL.test(value)) this.fail(name, `${label}: недопустимые символы.`);
    else if (/[<>]/.test(value)) this.fail(name, `${label}: символы < и > не разрешены.`);
    else if (length < min) this.fail(name, min === 1 ? `${label}: заполните поле.` : `${label}: не короче ${min} символов.`);
    else if (length > max) this.fail(name, `${label}: не длиннее ${max} символов.`);
    return value;
  }

  int(name: string, label: string, options: { min: number; max: number }): number {
    const value = this.raw(name).trim();
    const number = Number(value);
    if (!/^\d{1,12}$/.test(value) || !Number.isSafeInteger(number)) this.fail(name, `${label}: введите целое число.`);
    else if (number < options.min || number > options.max) this.fail(name, `${label}: от ${options.min} до ${options.max}.`);
    return Number.isSafeInteger(number) ? number : 0;
  }

  /** A number with at most `decimals` places. The decimal comma is accepted. */
  decimal(name: string, label: string, options: { min: number; max: number; decimals: number }): number {
    const value = this.raw(name).trim().replace(",", ".");
    const number = Number(value);
    const places = value.split(".")[1]?.length ?? 0;
    if (!/^\d{1,9}(\.\d+)?$/.test(value) || !Number.isFinite(number)) this.fail(name, `${label}: введите число.`);
    else if (places > options.decimals) this.fail(name, `${label}: не больше ${options.decimals} знаков после запятой.`);
    else if (number < options.min || number > options.max) this.fail(name, `${label}: от ${options.min} до ${options.max}.`);
    return Number.isFinite(number) ? number : 0;
  }

  /** Like decimal(), but an empty field is null. */
  optionalDecimal(name: string, label: string, options: { min: number; max: number; decimals: number }): number | null {
    return this.raw(name).trim() === "" ? null : this.decimal(name, label, options);
  }

  flag(name: string): boolean {
    return this.data.get(name) === "on" || this.data.get(name) === "true";
  }

  choice<T extends string>(name: string, label: string, allowed: readonly T[]): T {
    const value = this.raw(name);
    if (!(allowed as readonly string[]).includes(value)) {
      this.fail(name, `${label}: выберите значение из списка.`);
      return allowed[0];
    }
    return value as T;
  }

  /** A row id from a hidden field. */
  id(name: string): number | null {
    const value = this.raw(name).trim();
    return /^\d{1,15}$/.test(value) ? Number(value) : null;
  }

  string(name: string): string {
    return this.raw(name);
  }
}

export function failure(errors: FormErrors, message = "Проверьте поля формы."): ActionState {
  return { status: "error", message, errors, nonce: Date.now() };
}

export function success(message: string): ActionState {
  return { status: "ok", message, nonce: Date.now() };
}

// Postgres errors the owner can act on, instead of a stack trace.
export function describeDatabaseError(error: unknown): string {
  const code = typeof error === "object" && error !== null ? (error as { code?: string }).code : undefined;
  if (code === "23505") return "Такая запись уже существует.";
  if (code === "23514") return "Значение не прошло проверку базы данных.";
  if (code === "23503") return "Запись связана с другими данными.";
  return "Не удалось сохранить. Попробуйте ещё раз.";
}
