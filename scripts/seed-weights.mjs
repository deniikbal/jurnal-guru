import fs from "node:fs";
import { neon } from "@neondatabase/serverless";

for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2];
}

const sql = neon(process.env.DATABASE_URL);

const defaults = [
  ["Quiz", 20],
  ["Tugas", 20],
  ["Ulangan Harian", 30],
  ["ASAS", 30],
];

// Pemakaian: node scripts/seed-weights.mjs [NamaMapel]
// Tanpa argumen: isi bobot default untuk semua mapel yang belum punya.
const subjectFilter = process.argv[2] ?? null;
const subjectRows = subjectFilter
  ? await sql`select id, mapel from subjects where lower(mapel) = lower(${subjectFilter}) order by mapel`
  : await sql`select id, mapel from subjects order by mapel`;

if (subjectRows.length === 0) {
  console.log("Mapel tidak ditemukan.");
  process.exit(1);
}

for (const subject of subjectRows) {
  for (const [name, weight] of defaults) {
    await sql`
      insert into grade_weights (subject_id, name, weight)
      values (${subject.id}, ${name}, ${weight})
      on conflict (subject_id, name) do nothing
    `;
  }
}

console.log(
  JSON.stringify(
    await sql`
      select sub.mapel, w.name, w.weight
      from grade_weights w
      join subjects sub on sub.id = w.subject_id
      order by sub.mapel, w.created_at, w.name
    `,
  ),
);
