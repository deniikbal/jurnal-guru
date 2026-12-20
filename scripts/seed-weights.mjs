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

for (const [name, weight] of defaults) {
  await sql`
    insert into grade_weights (name, weight)
    values (${name}, ${weight})
    on conflict (name) do nothing
  `;
}

// Migrasi jurnal lama: samakan jenis penilaian enum dengan nama bobot.
const map = { Ulangan: "Ulangan Harian" };
const oldRows = await sql`
  select id, assessment_type::text as assessment_type
  from journals
  where assessment_type is not null and grade_weight_id is null
`;
for (const row of oldRows) {
  const target = map[row.assessment_type] ?? row.assessment_type;
  await sql`
    update journals
    set grade_weight_id = (
      select id from grade_weights where lower(name) = lower(${target}) limit 1
    )
    where id = ${row.id}
  `;
}

console.log(
  "weights:",
  JSON.stringify(
    await sql`select name, weight from grade_weights order by id`,
  ),
);
console.log(
  "journals:",
  JSON.stringify(
    await sql`
      select j.date, j.materi, j.has_assessment, j.assessment_type::text as old_type,
             w.name as weight_name, w.weight as weight
      from journals j
      left join grade_weights w on w.id = j.grade_weight_id
    `,
  ),
);
