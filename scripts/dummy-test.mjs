// Data dummy untuk testing alur harian — khusus akun deniikbal@gmail.com.
//   node scripts/dummy-test.mjs        -> isi data dummy hari ini (idempoten: bersihkan dulu, lalu isi)
//   node scripts/dummy-test.mjs clean  -> hapus semua data dummy yang pernah dibuat script ini
//
// Penanda: semua jurnal dummy berawalan "[DUMMY]" pada materi, jadi mudah dicari/dihapus.
// Jadwal dummy dilacak lewat scripts/dummy-test.ids.json.
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { neon } from "@neondatabase/serverless";

dotenv.config({ path: ".env.local" });
const sql = neon(process.env.DATABASE_URL);
const IDS_FILE = path.join(import.meta.dirname, "dummy-test.ids.json");

const GURU_EMAIL = "deniikbal@gmail.com";
const MARK = "[DUMMY]";

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
function todayDay() {
  return DAY_NAMES[new Date().getDay()];
}

async function readIds() {
  try {
    return JSON.parse(fs.readFileSync(IDS_FILE, "utf8"));
  } catch {
    return { scheduleIds: [], journalIds: [] };
  }
}

function writeIds(ids) {
  fs.writeFileSync(IDS_FILE, JSON.stringify(ids, null, 2));
}

async function clean() {
  const ids = await readIds();
  // Foto dummy: hapus dari Google Drive dulu (baris DB ikut cascade).
  const photos = await sql`
    select jp.drive_file_id from journal_photos jp
    join journals j on j.id = jp.journal_id
    where j.materi like ${MARK + "%"}`;
  if (photos.length) {
    const deleted = [];
    try {
      const { SignJWT, importPKCS8 } = await import("jose");
      const sa = JSON.parse(fs.readFileSync(
        process.env.GOOGLE_SERVICE_ACCOUNT_FILE, "utf8"));
      const key = await importPKCS8(sa.private_key, "RS256");
      const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/drive" })
        .setProtectedHeader({ alg: "RS256", typ: "JWT" })
        .setIssuer(sa.client_email)
        .setAudience("https://oauth2.googleapis.com/token")
        .setIssuedAt()
        .setExpirationTime("1h")
        .sign(key);
      const tr = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
          assertion,
        }),
      });
      const { access_token } = await tr.json();
      for (const row of photos) {
        const dr = await fetch(
          `https://www.googleapis.com/drive/v3/files/${row.drive_file_id}?supportsAllDrives=true`,
          { method: "DELETE", headers: { authorization: `Bearer ${access_token}` } });
        if (dr.ok || dr.status === 404) deleted.push(row.drive_file_id);
      }
    } catch (e) {
      console.log("Peringatan: pembersihan file Drive dilewati (" + e.message + ")");
    }
    console.log(`File foto dummy di Drive dihapus: ${deleted.length} dari ${photos.length}`);
  }
  if (ids.journalIds.length) {
    const r1 = await sql`
      delete from journals where id = any(${ids.journalIds}) returning id`;
    console.log(`Jurnal dummy dihapus: ${r1.length} (nilai ikut terhapus)`);
  }
  if (ids.scheduleIds.length) {
    const r2 = await sql`
      delete from schedules where id = any(${ids.scheduleIds}) returning id`;
    console.log(`Jadwal dummy dihapus: ${r2.length}`);
  }
  // Jaga-jaga: hapus jurnal bertanda DUMMY yang tidak tercatat di file.
  const r3 = await sql`
    delete from journals where materi like ${MARK + "%"} returning id`;
  if (r3.length) console.log(`Jurnal bertanda [DUMMY] lain ikut dihapus: ${r3.length}`);
  writeIds({ scheduleIds: [], journalIds: [] });
}

async function seed() {
  await clean();
  const [guru] = await sql`
    select id, name from users where email = ${GURU_EMAIL} and role = 'guru' limit 1`;
  if (!guru) throw new Error(`Akun ${GURU_EMAIL} tidak ditemukan`);

  const [pkwu] = await sql`select id from subjects where mapel = 'PKWU'`;
  const [kimia] = await sql`select id from subjects where mapel = 'Kimia'`;
  const [quizWeight] = await sql`
    select w.id, an.id as name_id from grade_weights w
    join subjects s on s.id = w.subject_id
    join assessment_names an on an.grade_weight_id = w.id
    where s.mapel = 'PKWU' and w.name = 'Quiz' and an.name = 'Quiz 1' limit 1`;
  if (!pkwu || !kimia || !quizWeight) throw new Error("Master mapel/bobot/nama penilaian belum lengkap");

  const classes = await sql`select id, classroom from classes where classroom in ('XI MIPA 1', 'X 1')`;
  const byName = Object.fromEntries(classes.map((c) => [c.classroom, c.id]));

  // 1) Dua jadwal dummy tambahan hari ini (Senin): jam 2 & jam 3.
  const day = todayDay();
  const inserted = await sql`
    insert into schedules (hari, jam_ke, jam_mulai, jam_selesai, mapel_id, classroom_id, teacher_id)
    values
      (${day}, 2, '08:30:00', '10:00:00', ${pkwu.id}, ${byName["XI MIPA 1"]}, ${guru.id}),
      (${day}, 3, '10:15:00', '11:45:00', ${kimia.id}, ${byName["X 1"]}, ${guru.id})
    on conflict do nothing
    returning id, jam_ke`;
  const scheduleIds = inserted.map((r) => r.id);
  console.log(`Jadwal dummy dibuat: ${inserted.map((r) => `jam ${r.jam_ke}`).join(", ") || "(sudah ada)"}`);

  // 2) Jurnal dummy + nilai untuk jadwal jam 2 (PKWU, XI MIPA 1).
  const jam2 = inserted.find((r) => r.jam_ke === 2);
  let journalIds = [];
  if (jam2) {
    const students = await sql`
      select id from students where classroom_id = ${byName["XI MIPA 1"]} order by name`;
    const [journal] = await sql`
      insert into journals (schedule_id, date, teacher_id, materi, has_assessment, grade_weight_id, assessment_name_id)
      values (${jam2.id}, current_date, ${guru.id},
        ${MARK + " Praktik mengolah bahan pangan setengah jadi — siswa berlatih sesuai lembar kerja."},
        true, ${quizWeight.id}, ${quizWeight.name_id})
      returning id`;
    journalIds = [journal.id];
    const studentIds = students.map((s) => s.id);
    const scores = students.map((_, i) => 70 + ((i * 7) % 26));
    await sql`
      insert into assessments (journal_id, student_id, score)
      select ${journal.id}, u, sc
      from unnest(${studentIds}::uuid[], ${scores}::double precision[]) as t(u, sc)
      on conflict do nothing`;
    console.log(`Jurnal dummy jam 2 dibuat + nilai ${studentIds.length} siswa (Quiz 1, skor 70-95).`);
  }

  // Jam 3 sengaja TIDAK diisi — untuk mencoba alur "Isi Jurnal" dari dashboard.
  console.log("Jadwal jam 3 sengaja kosong: coba alur Isi Jurnal dari dashboard.");

  writeIds({ scheduleIds, journalIds });
  console.log(`Selesai. ID tersimpan di ${IDS_FILE} untuk pembersihan.`);
}

const mode = process.argv[2] ?? "seed";
if (mode === "clean") await clean();
else await seed();
process.exit(0);
