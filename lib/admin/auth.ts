import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hasAdminSchema, sql } from "../db";
import { MAX_PASSWORD_LENGTH, hashPassword, verifyPassword } from "./password";

// Owner sign-in. Sessions are random tokens: the browser holds the token, the database holds
// only its SHA-256, so a leaked table cannot be replayed. Every page, server action and route
// handler of /admin calls requireAdmin() itself; nothing relies on the layout or the URL.

import { ADMIN_COOKIE as COOKIE_NAME, ADMIN_LOGIN } from "./constants";

export { ADMIN_HOME, ADMIN_LOGIN } from "./constants";

const SESSION_HOURS = 8;
const WINDOW_MINUTES = 15;
const LIMITS = { pair: 5, ip: 20, login: 50 } as const;

export type Admin = { id: number; login: string; role: "owner" };

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

// A real hash of a throwaway password, so an unknown login costs the same time as a wrong password.
let decoyHash: Promise<string> | undefined;
const getDecoyHash = () => (decoyHash ??= hashPassword(randomBytes(16).toString("hex")));

async function clientScope(): Promise<string> {
  const list = await headers();
  const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim() || list.get("x-real-ip") || "unknown";
  return sha256(forwarded).slice(0, 16);
}

export type LoginResult = { ok: true } | { ok: false; error: string };

export async function signIn(loginInput: string, password: string): Promise<LoginResult> {
  const login = loginInput.trim().toLowerCase();
  if (!login || login.length > 64 || !password || password.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, error: "Неверный логин или пароль." };
  }
  if (!(await hasAdminSchema())) {
    return { ok: false, error: "Панель управления ещё не настроена." };
  }
  const ip = await clientScope();
  const pairScope = `pair:${login}:${ip}`;
  const ipScope = `ip:${ip}`;
  const loginScope = `login:${login}`;

  const counts = await sql`
    SELECT scope, count(*)::int AS failures FROM admin_login_attempts
    WHERE scope IN (${pairScope}, ${ipScope}, ${loginScope}) AND attempted_at > now() - make_interval(mins => ${WINDOW_MINUTES})
    GROUP BY scope
  `;
  const failures = (scope: string) => Number(counts.find((row) => row.scope === scope)?.failures ?? 0);
  if (failures(pairScope) >= LIMITS.pair || failures(ipScope) >= LIMITS.ip || failures(loginScope) >= LIMITS.login) {
    return { ok: false, error: `Слишком много попыток. Подождите ${WINDOW_MINUTES} минут и попробуйте снова.` };
  }

  const users = await sql`SELECT id, password_hash, disabled FROM admin_users WHERE login = ${login}`;
  const user = users[0];
  const valid = await verifyPassword(password, user ? String(user.password_hash) : await getDecoyHash());
  if (!user || user.disabled || !valid) {
    await sql`
      INSERT INTO admin_login_attempts (scope) VALUES (${pairScope}), (${ipScope}), (${loginScope})
    `;
    return { ok: false, error: "Неверный логин или пароль." };
  }

  const token = randomBytes(32).toString("base64url");
  await sql`DELETE FROM admin_sessions WHERE expires_at < now()`;
  await sql`DELETE FROM admin_login_attempts WHERE scope IN (${pairScope}, ${loginScope}) OR attempted_at < now() - interval '1 day'`;
  await sql`
    INSERT INTO admin_sessions (token_hash, user_id, expires_at)
    VALUES (${sha256(token)}, ${user.id}, now() + make_interval(hours => ${SESSION_HOURS}))
  `;
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return { ok: true };
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (token && await hasAdminSchema()) await sql`DELETE FROM admin_sessions WHERE token_hash = ${sha256(token)}`;
  jar.delete(COOKIE_NAME);
}

// One lookup per request, even when a page and its components all ask.
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token || token.length > 100) return null;
  if (!(await hasAdminSchema())) return null;
  const rows = await sql`
    SELECT u.id, u.login, u.role
    FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id
    WHERE s.token_hash = ${sha256(token)} AND s.expires_at > now() AND NOT u.disabled
  `;
  const row = rows[0];
  return row && row.role === "owner" ? { id: Number(row.id), login: String(row.login), role: "owner" } : null;
});

/** For pages and server actions: the signed-in owner, or a redirect to the sign-in page. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect(ADMIN_LOGIN);
  return admin;
}

/** For route handlers: the owner, or null (the handler answers 401). */
export async function adminFromRequest(request: Request): Promise<Admin | null> {
  // Server actions are protected by Next's Origin check; route handlers do the same here.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return null;
  try {
    if (new URL(origin).host !== host) return null;
  } catch {
    return null;
  }
  return getAdmin();
}

export async function audit(admin: Admin, action: string, entity: string, entityId?: string | number) {
  await sql`
    INSERT INTO admin_audit_log (user_id, action, entity, entity_id)
    VALUES (${admin.id}, ${action}, ${entity}, ${entityId === undefined ? null : String(entityId)})
  `;
}
