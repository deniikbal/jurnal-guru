import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL belum diatur di .env.local");
}

const sql = neon(process.env.DATABASE_URL);
const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@sekolah.id")
  .trim()
  .toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD ?? "admin123";
const passwordHash = await bcrypt.hash(password, 10);

const inserted = await sql`
  insert into users (name, email, password_hash, role)
  values ('Administrator', ${email}, ${passwordHash}, 'admin')
  on conflict (email) do nothing
  returning id
`;

if (inserted.length > 0) {
  console.log(`Akun admin dibuat: ${email}`);
} else {
  console.log(`Akun admin sudah ada: ${email}`);
}
