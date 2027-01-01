import { timingSafeEqual } from "node:crypto";
import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { attendances, classes, schedules } from "@/lib/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
// Satu jam pelajaran dihitung 45 menit; jadwal 07:00–08:30 = 2 JP.
const JP_MINUTES = 45;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function sameKey(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function currentMonthJakarta(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

function monthRange(month: string): { start: string; end: string } {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

function toMinutes(timeValue: string): number {
  const [hours, minutes] = timeValue.split(":").map(Number);
  return hours * 60 + (minutes || 0);
}

export async function GET(request: Request) {
  const expectedKey = process.env.JURNAL_API_KEY;
  if (!expectedKey) {
    return json({ error: "JURNAL_API_KEY belum diatur di server." }, 500);
  }

  const url = new URL(request.url);
  const authHeader = request.headers.get("authorization") ?? "";
  const providedKey =
    (authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "") ||
    request.headers.get("x-api-key") ||
    url.searchParams.get("key") ||
    "";
  if (!providedKey || !sameKey(providedKey, expectedKey)) {
    return json({ error: "Tidak diizinkan." }, 401);
  }

  const bulanParam = url.searchParams.get("bulan")?.trim();
  if (bulanParam && !MONTH_RE.test(bulanParam)) {
    return json({ error: "Format bulan harus YYYY-MM, contoh 2027-01." }, 400);
  }
  const month = bulanParam || currentMonthJakarta();
  const { start, end } = monthRange(month);

  const rows = await db
    .select({
      tanggal: sql<string>`to_char(${attendances.date}, 'YYYY-MM-DD')`,
      kelas: classes.classroom,
      jamMulai: schedules.jamMulai,
      jamSelesai: schedules.jamSelesai,
      hadir: sql<number>`count(*) filter (where ${attendances.status} = 'Hadir')`.mapWith(
        Number,
      ),
      tidakHadir:
        sql<number>`count(*) filter (where ${attendances.status} <> 'Hadir')`.mapWith(
          Number,
        ),
    })
    .from(attendances)
    .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .where(and(gte(attendances.date, start), lte(attendances.date, end)))
    .groupBy(
      attendances.scheduleId,
      attendances.date,
      classes.classroom,
      schedules.jamMulai,
      schedules.jamSelesai,
    )
    .orderBy(asc(attendances.date), asc(classes.classroom));

  const data = rows.map((row) => ({
    tanggal: row.tanggal,
    kelas: row.kelas,
    jp: Math.max(
      1,
      Math.round((toMinutes(row.jamSelesai) - toMinutes(row.jamMulai)) / JP_MINUTES),
    ),
    hadir: row.hadir,
    tidak_hadir: row.tidakHadir,
  }));

  return json(data);
}
