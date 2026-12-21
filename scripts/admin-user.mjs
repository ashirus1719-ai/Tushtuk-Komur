// Creates the owner's admin account, or resets its password (and signs it out everywhere).
//
//   npm run admin:user -- <login>
//
// The password is typed at a hidden prompt (or taken from ADMIN_PASSWORD for automation).
// Only a scrypt hash is stored. DATABASE_URL comes from .env.local (see package.json).
import { createInterface } from "node:readline";
import { neon } from "@neondatabase/serverless";
import { hashPassword, passwordProblem } from "../lib/admin/password.ts";

const login = (process.argv[2] ?? "").trim().toLowerCase();
if (!/^[a-z0-9._@-]{3,64}$/.test(login)) {
  console.error("Usage: npm run admin:user -- <login>   (3-64 characters: a-z, 0-9, . _ @ -)");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Run through `npm run admin:user` so .env.local is loaded.");
  process.exit(1);
}

function askHidden(prompt) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (text) => {
      if (text.includes(prompt)) process.stdout.write(text);
    };
    rl.question(prompt, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  password = await askHidden("New password: ");
  if (password !== (await askHidden("Repeat password: "))) {
    console.error("The passwords do not match.");
    process.exit(1);
  }
}
const problem = passwordProblem(password);
if (problem) {
  console.error(problem);
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const hash = await hashPassword(password);
const rows = await sql`
  INSERT INTO admin_users (login, password_hash) VALUES (${login}, ${hash})
  ON CONFLICT (login) DO UPDATE SET password_hash = EXCLUDED.password_hash, password_changed_at = now(), disabled = false
  RETURNING id, (xmax = 0) AS created`;
await sql`DELETE FROM admin_sessions WHERE user_id = ${rows[0].id}`;
console.log(rows[0].created ? `Created owner account "${login}".` : `Password of "${login}" reset; all its sessions were closed.`);
