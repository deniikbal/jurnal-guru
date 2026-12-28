import {
  and,
  asc,
  avg,
  count,
  desc,
  eq,
  gte,
  inArray,
  lte,
  max,
  min,
  notInArray,
  sql,
} from "drizzle-orm";
import { db } from "@/lib/db";
import {
  assessmentNames,
  assessments,
  attendances,
  classes,
  gradeWeights,
  journalPhotos,
  journals,
  schedules,
  students,
  subjects,
  users,
} from "@/lib/db/schema";
import { classNaturalOrder } from "@/lib/class-order";
import { formatPercent, monthStartISO, todayISO } from "@/lib/format";
import { draftMateri } from "@/lib/ai";
import {
  driveConfigured,
  driveDelete,
  driveDownload,
  driveUpload,
} from "@/lib/drive";
import type { SessionPayload } from "@/lib/session-token";
import { taughtSubjectIds } from "@/lib/teacher-scope";
import { isUuid } from "@/lib/ids";
import {
  DAYS,
  assessmentNameSchema,
  attendanceSessionSchema,
  attendanceStatusSchema,
  journalInputSchema,
  scheduleSchema,
} from "@/lib/validations";
import {
  ApiError,
  classSortCompare,
  firstZodError,
  isValidDate,
  json,
  pagingFrom,
  pagingMeta,
  readJson,
  requireApiSession,
} from "./core";

const dayOrderSql = sql`case ${schedules.hari} when 'Senin' then 1 when 'Selasa' then 2 when 'Rabu' then 3 when 'Kamis' then 4 when 'Jumat' then 5 when 'Sabtu' then 6 else 7 end`;

async function assertJournalAccess(
  journalId: string,
  session: SessionPayload,
): Promise<void> {
  const [row] = await db
    .select({
      scheduleTeacherId: schedules.teacherId,
      journalTeacherId: journals.teacherId,
    })
    .from(journals)
    .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
    .where(eq(journals.id, journalId))
    .limit(1);
  if (!row) throw new ApiError(404, "Jurnal tidak ditemukan.");
  if (
    session.role !== "admin" &&
    row.scheduleTeacherId !== session.userId &&
    row.journalTeacherId !== session.userId
  ) {
    throw new ApiError(403, "Anda tidak punya akses ke jurnal ini.");
  }
}

function safeFileNameParts(kelas: string, tanggal: string, guru: string): string {
  const clean = (s: string) =>
    s.replace(/[\\/]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 60);
  return `${clean(kelas)}-${tanggal}-${clean(guru)}`;
}

async function loadPhotoItems(journalId: string) {
  return db
    .select({
      id: journalPhotos.id,
      fileName: journalPhotos.fileName,
      caption: journalPhotos.caption,
      position: journalPhotos.position,
      createdAt: journalPhotos.createdAt,
    })
    .from(journalPhotos)
    .where(eq(journalPhotos.journalId, journalId))
    .orderBy(asc(journalPhotos.position), asc(journalPhotos.createdAt));
}

async function loadScheduleItem(id: string) {
  const [row] = await db
    .select({
      id: schedules.id,
      hari: schedules.hari,
      jamKe: schedules.jamKe,
      jamMulai: schedules.jamMulai,
      jamSelesai: schedules.jamSelesai,
      mapelId: schedules.mapelId,
      mapel: subjects.mapel,
      classroomId: schedules.classroomId,
      classroom: classes.classroom,
      teacherId: schedules.teacherId,
      teacherName: users.name,
    })
    .from(schedules)
    .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .leftJoin(users, eq(schedules.teacherId, users.id))
    .where(eq(schedules.id, id))
    .limit(1);
  return row
    ? {
        ...row,
        jamMulai: row.jamMulai.slice(0, 5),
        jamSelesai: row.jamSelesai.slice(0, 5),
      }
    : null;
}

async function validateScheduleBody(body: Record<string, unknown>) {
  const parsed = scheduleSchema.safeParse({
    hari: body.hari,
    jamKe: body.jamKe,
    jamMulai: body.jamMulai,
    jamSelesai: body.jamSelesai,
    mapelId: body.mapelId,
    classroomId: body.classroomId,
    teacherId: body.teacherId ?? "none",
  });
  if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
  const { hari, jamKe, jamMulai, jamSelesai, mapelId, classroomId } = parsed.data;
  const teacherId =
    parsed.data.teacherId && parsed.data.teacherId !== "none"
      ? parsed.data.teacherId
      : null;
  return { hari, jamKe, jamMulai, jamSelesai, mapelId, classroomId, teacherId };
}

export async function handleAcademicRoutes(
  method: string,
  segments: string[],
  request: Request,
  url: URL,
): Promise<Response | null> {
  const [head, id] = segments;
  const path = segments.join("/");

  // ---------------- Schedules ----------------
  if (path === "schedules" && method === "GET") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    const conds = [];
    const classroomId = url.searchParams.get("classroomId") ?? "";
    const teacherIdParam = url.searchParams.get("teacherId") ?? "";
    if (isAdmin) {
      if (classroomId && isUuid(classroomId)) {
        conds.push(eq(schedules.classroomId, classroomId));
      }
      if (teacherIdParam && isUuid(teacherIdParam)) {
        conds.push(eq(schedules.teacherId, teacherIdParam));
      }
    } else {
      conds.push(eq(schedules.teacherId, session.userId));
    }
    const rows = await db
      .select({
        id: schedules.id,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapelId: schedules.mapelId,
        mapel: subjects.mapel,
        classroomId: schedules.classroomId,
        classroom: classes.classroom,
        teacherId: schedules.teacherId,
        teacherName: users.name,
      })
      .from(schedules)
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(schedules.teacherId, users.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(asc(dayOrderSql), asc(schedules.jamKe), ...classNaturalOrder());
    return json({
      items: rows.map((row) => ({
        ...row,
        jamMulai: row.jamMulai.slice(0, 5),
        jamSelesai: row.jamSelesai.slice(0, 5),
      })),
    });
  }

  if (path === "schedules" && method === "POST") {
    await requireApiSession(request, true);
    const body = await readJson(request);
    const data = await validateScheduleBody(body);
    const [mapel] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.id, data.mapelId))
      .limit(1);
    if (!mapel) throw new ApiError(400, "Mata pelajaran tidak ditemukan.");
    const [kelas] = await db
      .select({ id: classes.id, classroom: classes.classroom })
      .from(classes)
      .where(eq(classes.id, data.classroomId))
      .limit(1);
    if (!kelas) throw new ApiError(400, "Kelas tidak ditemukan.");
    if (data.teacherId) {
      const [guru] = await db
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(eq(users.id, data.teacherId))
        .limit(1);
      if (!guru || guru.role !== "guru") {
        throw new ApiError(400, "Akun guru tidak ditemukan.");
      }
    }
    const [bentrokKelas] = await db
      .select({ id: schedules.id })
      .from(schedules)
      .where(
        and(
          eq(schedules.hari, data.hari),
          eq(schedules.jamKe, data.jamKe),
          eq(schedules.classroomId, data.classroomId),
        ),
      )
      .limit(1);
    if (bentrokKelas) {
      throw new ApiError(
        409,
        `${kelas.classroom} sudah punya jadwal di ${data.hari} jam ke-${data.jamKe}.`,
      );
    }
    if (data.teacherId) {
      const [bentrokGuru] = await db
        .select({ id: schedules.id })
        .from(schedules)
        .where(
          and(
            eq(schedules.hari, data.hari),
            eq(schedules.jamKe, data.jamKe),
            eq(schedules.teacherId, data.teacherId),
          ),
        )
        .limit(1);
      if (bentrokGuru) {
        throw new ApiError(409, "Guru sudah mengajar di waktu tersebut.");
      }
    }
    const [created] = await db
      .insert(schedules)
      .values(data)
      .returning({ id: schedules.id });
    return json({ item: await loadScheduleItem(created.id) }, 201);
  }

  if (head === "schedules" && segments.length === 2 && method === "PUT") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const body = await readJson(request);
    const data = await validateScheduleBody(body);
    const [mapel] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.id, data.mapelId))
      .limit(1);
    if (!mapel) throw new ApiError(400, "Mata pelajaran tidak ditemukan.");
    const [kelas] = await db
      .select({ id: classes.id, classroom: classes.classroom })
      .from(classes)
      .where(eq(classes.id, data.classroomId))
      .limit(1);
    if (!kelas) throw new ApiError(400, "Kelas tidak ditemukan.");
    if (data.teacherId) {
      const [guru] = await db
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(eq(users.id, data.teacherId))
        .limit(1);
      if (!guru || guru.role !== "guru") {
        throw new ApiError(400, "Akun guru tidak ditemukan.");
      }
    }
    const [bentrokKelas] = await db
      .select({ id: schedules.id })
      .from(schedules)
      .where(
        and(
          eq(schedules.hari, data.hari),
          eq(schedules.jamKe, data.jamKe),
          eq(schedules.classroomId, data.classroomId),
        ),
      )
      .limit(1);
    if (bentrokKelas && bentrokKelas.id !== id) {
      throw new ApiError(
        409,
        `${kelas.classroom} sudah punya jadwal di ${data.hari} jam ke-${data.jamKe}.`,
      );
    }
    if (data.teacherId) {
      const [bentrokGuru] = await db
        .select({ id: schedules.id })
        .from(schedules)
        .where(
          and(
            eq(schedules.hari, data.hari),
            eq(schedules.jamKe, data.jamKe),
            eq(schedules.teacherId, data.teacherId),
          ),
        )
        .limit(1);
      if (bentrokGuru && bentrokGuru.id !== id) {
        throw new ApiError(409, "Guru sudah mengajar di waktu tersebut.");
      }
    }
    const updated = await db
      .update(schedules)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schedules.id, id))
      .returning({ id: schedules.id });
    if (updated.length === 0) throw new ApiError(404, "Jadwal tidak ditemukan.");
    return json({ item: await loadScheduleItem(id) });
  }

  if (head === "schedules" && segments.length === 2 && method === "DELETE") {
    await requireApiSession(request, true);
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const removed = await db
      .delete(schedules)
      .where(eq(schedules.id, id))
      .returning({ id: schedules.id });
    if (removed.length === 0) throw new ApiError(404, "Jadwal tidak ditemukan.");
    return json({ ok: true });
  }

  // ---------------- Attendance ----------------
  if (path === "attendance" && method === "GET") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    const { page, pageSize, offset } = pagingFrom(url);
    const today = todayISO();
    const fromRaw = url.searchParams.get("from");
    const toRaw = url.searchParams.get("to");
    const from = isValidDate(fromRaw) ? fromRaw : monthStartISO(today);
    const to = isValidDate(toRaw) ? toRaw : today;
    const classroomId = isAdmin && isUuid(url.searchParams.get("classroomId"))
      ? (url.searchParams.get("classroomId") as string)
      : undefined;
    const todayNameRaw = new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      timeZone: "Asia/Jakarta",
    }).format(new Date());
    const todayName: (typeof DAYS)[number] =
      (DAYS as readonly string[]).includes(todayNameRaw)
        ? (todayNameRaw as (typeof DAYS)[number])
        : "Senin";
    const todayConds = [eq(schedules.hari, todayName)];
    if (!isAdmin) todayConds.push(eq(schedules.teacherId, session.userId));
    if (classroomId) todayConds.push(eq(schedules.classroomId, classroomId));
    const [todayRows, todayFilledRows] = await Promise.all([
      db
        .select({
          id: schedules.id,
          jamKe: schedules.jamKe,
          jamMulai: schedules.jamMulai,
          jamSelesai: schedules.jamSelesai,
          mapel: subjects.mapel,
          classroom: classes.classroom,
          teacherName: users.name,
        })
        .from(schedules)
        .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
        .innerJoin(classes, eq(schedules.classroomId, classes.id))
        .leftJoin(users, eq(schedules.teacherId, users.id))
        .where(and(...todayConds))
        .orderBy(asc(schedules.jamKe), ...classNaturalOrder()),
      db
        .select({ scheduleId: attendances.scheduleId, total: count() })
        .from(attendances)
        .where(eq(attendances.date, today))
        .groupBy(attendances.scheduleId),
    ]);
    const todayFilledMap = new Map(
      todayFilledRows.map((row) => [row.scheduleId, Number(row.total)]),
    );
    const conds = [gte(attendances.date, from), lte(attendances.date, to)];
    if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
    if (classroomId) conds.push(eq(schedules.classroomId, classroomId));
    const where = and(...conds);

    const [summaryRow] = await db
      .select({
        total: count(),
        sessions: sql<number>`count(distinct (${attendances.scheduleId}, ${attendances.date}))`.mapWith(
          Number,
        ),
        hadir: sql<number>`count(*) filter (where ${attendances.status} = 'Hadir')`.mapWith(
          Number,
        ),
        sakit: sql<number>`count(*) filter (where ${attendances.status} = 'Sakit')`.mapWith(
          Number,
        ),
        izin: sql<number>`count(*) filter (where ${attendances.status} = 'Izin')`.mapWith(
          Number,
        ),
        alpa: sql<number>`count(*) filter (where ${attendances.status} = 'Alpa')`.mapWith(
          Number,
        ),
      })
      .from(attendances)
      .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
      .where(where);
    const totalSessions = Number(summaryRow?.sessions ?? 0);

    const rows = await db
      .select({
        scheduleId: attendances.scheduleId,
        date: attendances.date,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        teacherName: users.name,
        total: count(),
        hadir: sql<string>`count(*) filter (where ${attendances.status} = 'Hadir')`,
        sakit: sql<string>`count(*) filter (where ${attendances.status} = 'Sakit')`,
        izin: sql<string>`count(*) filter (where ${attendances.status} = 'Izin')`,
        alpa: sql<string>`count(*) filter (where ${attendances.status} = 'Alpa')`,
      })
      .from(attendances)
      .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(schedules.teacherId, users.id))
      .where(where)
      .groupBy(
        attendances.scheduleId,
        attendances.date,
        schedules.hari,
        schedules.jamKe,
        schedules.jamMulai,
        schedules.jamSelesai,
        subjects.mapel,
        classes.classroom,
        users.name,
      )
      .orderBy(desc(attendances.date), asc(schedules.jamKe), ...classNaturalOrder())
      .limit(pageSize)
      .offset(offset);

    return json({
      stats: {
        total: Number(summaryRow?.total ?? 0),
        sessions: totalSessions,
        hadir: Number(summaryRow?.hadir ?? 0),
        sakit: Number(summaryRow?.sakit ?? 0),
        izin: Number(summaryRow?.izin ?? 0),
        alpa: Number(summaryRow?.alpa ?? 0),
      },
      items: rows.map((row) => ({
        scheduleId: row.scheduleId,
        date: row.date,
        hari: row.hari,
        jamKe: row.jamKe,
        jamMulai: row.jamMulai.slice(0, 5),
        jamSelesai: row.jamSelesai.slice(0, 5),
        mapel: row.mapel,
        classroom: row.classroom,
        teacherName: row.teacherName,
        total: Number(row.total),
        hadir: Number(row.hadir),
        sakit: Number(row.sakit),
        izin: Number(row.izin),
        alpa: Number(row.alpa),
      })),
      todayDate: today,
      todayHari: todayName,
      todaySchedules: todayRows.map((row) => ({
        scheduleId: row.id,
        jamKe: row.jamKe,
        jamMulai: row.jamMulai.slice(0, 5),
        jamSelesai: row.jamSelesai.slice(0, 5),
        mapel: row.mapel,
        classroom: row.classroom,
        teacherName: row.teacherName,
        filled: todayFilledMap.get(row.id) ?? 0,
      })),
      ...pagingMeta(totalSessions, page, pageSize),
    });
  }

  if (path === "attendance/session" && method === "GET") {
    const session = await requireApiSession(request);
    const parsed = attendanceSessionSchema.safeParse({
      scheduleId: url.searchParams.get("scheduleId"),
      date: url.searchParams.get("date"),
    });
    if (!parsed.success) throw new ApiError(400, "Jadwal atau tanggal tidak valid.");
    const [schedule] = await db
      .select({
        id: schedules.id,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        classroomId: schedules.classroomId,
        teacherId: schedules.teacherId,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        teacherName: users.name,
      })
      .from(schedules)
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(schedules.teacherId, users.id))
      .where(eq(schedules.id, parsed.data.scheduleId))
      .limit(1);
    if (!schedule) throw new ApiError(404, "Jadwal tidak ditemukan.");
    if (session.role !== "admin" && schedule.teacherId !== session.userId) {
      throw new ApiError(403, "Anda tidak memiliki akses ke jadwal ini.");
    }
    const [studentRows, existingRows] = await Promise.all([
      db
        .select({ id: students.id, name: students.name, nis: students.nis })
        .from(students)
        .where(eq(students.classroomId, schedule.classroomId))
        .orderBy(asc(students.name)),
      db
        .select()
        .from(attendances)
        .where(
          and(
            eq(attendances.scheduleId, schedule.id),
            eq(attendances.date, parsed.data.date),
          ),
        ),
    ]);
    const existingMap = new Map(
      existingRows.map((row) => [
        row.studentId,
        { status: row.status, notes: row.notes ?? "" },
      ]),
    );
    return json({
      schedule: {
        id: schedule.id,
        hari: schedule.hari,
        jamKe: schedule.jamKe,
        jamMulai: schedule.jamMulai.slice(0, 5),
        jamSelesai: schedule.jamSelesai.slice(0, 5),
        mapel: schedule.mapel,
        classroom: schedule.classroom,
        teacherName: schedule.teacherName,
      },
      date: parsed.data.date,
      existing: existingRows.length > 0,
      students: studentRows.map((student) => {
        const found = existingMap.get(student.id);
        return {
          ...student,
          status: found?.status ?? "Hadir",
          notes: found?.notes ?? "",
        };
      }),
    });
  }

  if (path === "attendance/session" && method === "POST") {
    const session = await requireApiSession(request);
    const body = await readJson(request);
    const parsed = attendanceSessionSchema.safeParse({
      scheduleId: body.scheduleId,
      date: body.date,
    });
    if (!parsed.success) throw new ApiError(400, "Jadwal atau tanggal tidak valid.");
    const { scheduleId, date } = parsed.data;
    const [schedule] = await db
      .select()
      .from(schedules)
      .where(eq(schedules.id, scheduleId))
      .limit(1);
    if (!schedule) throw new ApiError(404, "Jadwal tidak ditemukan.");
    if (session.role !== "admin" && schedule.teacherId !== session.userId) {
      throw new ApiError(403, "Anda tidak memiliki akses ke jadwal ini.");
    }
    const classStudents = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.classroomId, schedule.classroomId));
    if (classStudents.length === 0) {
      throw new ApiError(400, "Belum ada siswa di kelas ini.");
    }
    const allowed = new Set(classStudents.map((s) => s.id));
    const rawRecords = Array.isArray(body.records) ? body.records : [];
    const rows = [];
    for (const raw of rawRecords) {
      if (!raw || typeof raw !== "object") continue;
      const rec = raw as Record<string, unknown>;
      const studentId = String(rec.studentId ?? "");
      if (!isUuid(studentId) || !allowed.has(studentId)) continue;
      const statusParsed = attendanceStatusSchema.safeParse(
        String(rec.status ?? "Hadir"),
      );
      if (!statusParsed.success) continue;
      const notesRaw = String(rec.notes ?? "").trim().slice(0, 300);
      rows.push({
        scheduleId,
        studentId,
        date,
        status: statusParsed.data,
        notes: notesRaw ? notesRaw : null,
        recordedBy: session.userId,
      });
    }
    if (rows.length === 0) throw new ApiError(400, "Data siswa tidak lengkap.");
    await db
      .insert(attendances)
      .values(rows)
      .onConflictDoUpdate({
        target: [
          attendances.scheduleId,
          attendances.studentId,
          attendances.date,
        ],
        set: {
          status: sql`excluded.status`,
          notes: sql`excluded.notes`,
          recordedBy: sql`excluded.recorded_by`,
          updatedAt: new Date(),
        },
      });
    return json({ ok: true });
  }

  // ---------------- Journals ----------------
  if (path === "journals" && method === "GET") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    const { page, pageSize, offset } = pagingFrom(url);
    const today = todayISO();
    const fromRaw = url.searchParams.get("from");
    const toRaw = url.searchParams.get("to");
    const from = isValidDate(fromRaw) ? fromRaw : monthStartISO(today);
    const to = isValidDate(toRaw) ? toRaw : today;
    const classroomId = isAdmin && isUuid(url.searchParams.get("classroomId"))
      ? (url.searchParams.get("classroomId") as string)
      : undefined;
    const conds = [gte(journals.date, from), lte(journals.date, to)];
    if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
    if (classroomId) conds.push(eq(schedules.classroomId, classroomId));
    const where = and(...conds);

    const [[summaryRow], [scoreRow]] = await Promise.all([
      db
        .select({
          total: count(journals.id),
          withAssessment:
            sql<number>`count(*) filter (where ${journals.hasAssessment})`.mapWith(
              Number,
            ),
        })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .where(where),
      db
        .select({
          totalNilai: count(assessments.id),
          rata: avg(assessments.score),
        })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .innerJoin(assessments, eq(assessments.journalId, journals.id))
        .where(and(...conds, eq(journals.hasAssessment, true))),
    ]);
    const total = Number(summaryRow?.total ?? 0);
    const withAssessment = Number(summaryRow?.withAssessment ?? 0);
    const totalNilai = Number(scoreRow?.totalNilai ?? 0);
    const averageScore =
      scoreRow?.rata != null && Number.isFinite(Number(scoreRow.rata))
        ? Number(scoreRow.rata)
        : null;

    const rows = await db
      .select({
        id: journals.id,
        scheduleId: journals.scheduleId,
        date: journals.date,
        materi: journals.materi,
        hasAssessment: journals.hasAssessment,
        assessmentName: assessmentNames.name,
        assessmentType: gradeWeights.name,
        assessmentWeight: gradeWeights.weight,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        teacherName: users.name,
        jumlah: count(assessments.id),
        rata: avg(assessments.score),
      })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(journals.teacherId, users.id))
      .leftJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
      .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
      .leftJoin(assessments, eq(assessments.journalId, journals.id))
      .where(where)
      .groupBy(
        journals.id,
        schedules.id,
        subjects.id,
        classes.id,
        users.name,
        assessmentNames.id,
        assessmentNames.name,
        gradeWeights.id,
        gradeWeights.name,
        gradeWeights.weight,
      )
      .orderBy(desc(journals.date), asc(schedules.jamKe))
      .limit(pageSize)
      .offset(offset);

    return json({
      stats: {
        total,
        withAssessment,
        withoutAssessment: Math.max(0, total - withAssessment),
        totalNilai,
        averageScore,
      },
      items: rows.map((row) => ({
        id: row.id,
        scheduleId: row.scheduleId,
        date: row.date,
        hari: row.hari,
        jamKe: row.jamKe,
        jamMulai: row.jamMulai.slice(0, 5),
        jamSelesai: row.jamSelesai.slice(0, 5),
        mapel: row.mapel,
        classroom: row.classroom,
        teacherName: row.teacherName,
        materi: row.materi,
        hasAssessment: row.hasAssessment,
        assessmentName: row.assessmentName ?? null,
        assessmentType: row.assessmentType ?? null,
        assessmentWeight: row.assessmentWeight ?? null,
        jumlahSiswa: Number(row.jumlah),
        rataRata: row.rata != null ? Number(row.rata) : null,
      })),
      ...pagingMeta(total, page, pageSize),
    });
  }

  if (path === "journals/session" && method === "GET") {
    const session = await requireApiSession(request);
    const parsed = attendanceSessionSchema.safeParse({
      scheduleId: url.searchParams.get("scheduleId"),
      date: url.searchParams.get("date"),
    });
    if (!parsed.success) throw new ApiError(400, "Jadwal atau tanggal tidak valid.");
    const [schedule] = await db
      .select({
        id: schedules.id,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        classroomId: schedules.classroomId,
        mapelId: schedules.mapelId,
        teacherId: schedules.teacherId,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        teacherName: users.name,
      })
      .from(schedules)
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(schedules.teacherId, users.id))
      .where(eq(schedules.id, parsed.data.scheduleId))
      .limit(1);
    if (!schedule) throw new ApiError(404, "Jadwal tidak ditemukan.");
    if (session.role !== "admin" && schedule.teacherId !== session.userId) {
      throw new ApiError(403, "Anda tidak memiliki akses ke jadwal ini.");
    }
    const [studentRows, weightRows, assessmentNameRows, existingRows] =
      await Promise.all([
        db
          .select({ id: students.id, name: students.name, nis: students.nis })
          .from(students)
          .where(eq(students.classroomId, schedule.classroomId))
          .orderBy(asc(students.name)),
        db
          .select({
            id: gradeWeights.id,
            name: gradeWeights.name,
            weight: gradeWeights.weight,
          })
          .from(gradeWeights)
          .where(eq(gradeWeights.subjectId, schedule.mapelId))
          .orderBy(asc(gradeWeights.createdAt), asc(gradeWeights.name)),
        db
          .select({
            id: assessmentNames.id,
            gradeWeightId: assessmentNames.gradeWeightId,
            name: assessmentNames.name,
          })
          .from(assessmentNames)
          .innerJoin(
            gradeWeights,
            eq(assessmentNames.gradeWeightId, gradeWeights.id),
          )
          .where(eq(gradeWeights.subjectId, schedule.mapelId))
          .orderBy(
            asc(gradeWeights.createdAt),
            asc(gradeWeights.name),
            asc(assessmentNames.createdAt),
            asc(assessmentNames.name),
          ),
        db
          .select()
          .from(journals)
          .where(
            and(
              eq(journals.scheduleId, schedule.id),
              eq(journals.date, parsed.data.date),
            ),
          )
          .limit(1),
      ]);
    const existingJournal = existingRows[0] ?? null;
    const scoreMap = new Map<string, number | null>();
    if (existingJournal) {
      const assessmentRows = await db
        .select()
        .from(assessments)
        .where(eq(assessments.journalId, existingJournal.id));
      for (const row of assessmentRows) {
        scoreMap.set(row.studentId, row.score === null ? null : Number(row.score));
      }
    }
    return json({
      schedule: {
        id: schedule.id,
        hari: schedule.hari,
        jamKe: schedule.jamKe,
        jamMulai: schedule.jamMulai.slice(0, 5),
        jamSelesai: schedule.jamSelesai.slice(0, 5),
        mapel: schedule.mapel,
        classroom: schedule.classroom,
        teacherName: schedule.teacherName,
      },
      date: parsed.data.date,
      journal: existingJournal
        ? {
            id: existingJournal.id,
            materi: existingJournal.materi,
            hasAssessment: existingJournal.hasAssessment,
            gradeWeightId: existingJournal.gradeWeightId,
            assessmentNameId: existingJournal.assessmentNameId,
          }
        : null,
      students: studentRows.map((student) => ({
        ...student,
        score: existingJournal ? scoreMap.get(student.id) ?? null : null,
      })),
      gradeWeights: weightRows,
      assessmentNames: assessmentNameRows,
      photos: existingJournal
        ? (await loadPhotoItems(existingJournal.id)).map((p) => ({
            id: p.id,
            fileName: p.fileName,
            caption: p.caption,
            position: p.position,
            createdAt: p.createdAt.toISOString(),
          }))
        : [],
    });
  }

  if (head === "journals" && segments.length === 3 && segments[2] === "photos" && method === "GET") {
    const session = await requireApiSession(request);
    const journalId = segments[1];
    if (!isUuid(journalId)) throw new ApiError(400, "Data tidak valid.");
    await assertJournalAccess(journalId, session);
    const items = await loadPhotoItems(journalId);
    return json({
      items: items.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
    });
  }

  if (head === "journals" && segments.length === 3 && segments[2] === "photos" && method === "POST") {
    const session = await requireApiSession(request);
    const journalId = segments[1];
    if (!isUuid(journalId)) throw new ApiError(400, "Data tidak valid.");
    await assertJournalAccess(journalId, session);
    if (!driveConfigured()) {
      throw new ApiError(503, "Penyimpanan foto belum diaktifkan di server.");
    }
    const [countRow] = await db
      .select({ value: count() })
      .from(journalPhotos)
      .where(eq(journalPhotos.journalId, journalId));
    if (Number(countRow?.value ?? 0) >= 6) {
      throw new ApiError(400, "Maksimal 6 foto per jurnal.");
    }
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new ApiError(400, "Foto tidak ditemukan.");
    if (!file.type.startsWith("image/")) {
      throw new ApiError(400, "Berkas harus berupa gambar.");
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new ApiError(400, "Ukuran foto maksimal 5 MB.");
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const [info] = await db
      .select({
        date: journals.date,
        classroom: classes.classroom,
        journalTeacherName: users.name,
      })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(journals.teacherId, users.id))
      .where(eq(journals.id, journalId))
      .limit(1);
    const teacherName = info?.journalTeacherName || session.name;
    const ext = file.type === "image/png" ? "png" : "jpg";
    const base = safeFileNameParts(
      info?.classroom ?? "jurnal",
      String(info?.date ?? todayISO()),
      teacherName,
    );
    const [dupRow] = await db
      .select({ value: count() })
      .from(journalPhotos)
      .where(
        and(
          eq(journalPhotos.journalId, journalId),
          eq(journalPhotos.fileName, base + "." + ext),
        ),
      );
    const safeName = Number(dupRow?.value ?? 0) > 0
      ? `${base}-${Number(dupRow.value) + 1}.${ext}`
      : `${base}.${ext}`;
    const fileId = await driveUpload(safeName, file.type || "image/jpeg", bytes);
    const [posRow] = await db
      .select({ value: count() })
      .from(journalPhotos)
      .where(eq(journalPhotos.journalId, journalId));
    const caption = String(form.get("caption") ?? "").trim();
    const [created] = await db
      .insert(journalPhotos)
      .values({
        journalId,
        driveFileId: fileId,
        fileName: safeName,
        caption: caption.length > 0 ? caption : null,
        position: Number(posRow?.value ?? 0),
      })
      .returning({ id: journalPhotos.id });
    return json(
      {
        item: {
          id: created.id,
          fileName: safeName,
          caption: caption.length > 0 ? caption : null,
          position: Number(posRow?.value ?? 0),
        },
      },
      201,
    );
  }

  if (head === "photos" && segments.length === 3 && segments[2] === "raw" && method === "GET") {
    const session = await requireApiSession(request);
    const photoId = segments[1];
    if (!isUuid(photoId)) throw new ApiError(400, "Data tidak valid.");
    const [photo] = await db
      .select({
        journalId: journalPhotos.journalId,
        driveFileId: journalPhotos.driveFileId,
      })
      .from(journalPhotos)
      .where(eq(journalPhotos.id, photoId))
      .limit(1);
    if (!photo) throw new ApiError(404, "Foto tidak ditemukan.");
    await assertJournalAccess(photo.journalId, session);
    const { bytes, mimeType } = await driveDownload(photo.driveFileId);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "content-type": mimeType,
        "cache-control": "private, max-age=86400",
      },
    });
  }

  if (head === "photos" && segments.length === 2 && method === "DELETE") {
    const session = await requireApiSession(request);
    const photoId = segments[1];
    if (!isUuid(photoId)) throw new ApiError(400, "Data tidak valid.");
    const [photo] = await db
      .select({
        journalId: journalPhotos.journalId,
        driveFileId: journalPhotos.driveFileId,
      })
      .from(journalPhotos)
      .where(eq(journalPhotos.id, photoId))
      .limit(1);
    if (!photo) throw new ApiError(404, "Foto tidak ditemukan.");
    await assertJournalAccess(photo.journalId, session);
    await driveDelete(photo.driveFileId).catch(() => {});
    await db.delete(journalPhotos).where(eq(journalPhotos.id, photoId));
    return json({ ok: true });
  }

  if (path === "journals/session" && method === "POST") {
    const session = await requireApiSession(request);
    const body = await readJson(request);
    const sessionParsed = attendanceSessionSchema.safeParse({
      scheduleId: body.scheduleId,
      date: body.date,
    });
    if (!sessionParsed.success) {
      throw new ApiError(400, "Jadwal atau tanggal tidak valid.");
    }
    const { scheduleId, date } = sessionParsed.data;
    const [schedule] = await db
      .select()
      .from(schedules)
      .where(eq(schedules.id, scheduleId))
      .limit(1);
    if (!schedule) throw new ApiError(404, "Jadwal tidak ditemukan.");
    if (session.role !== "admin" && schedule.teacherId !== session.userId) {
      throw new ApiError(403, "Anda tidak memiliki akses ke jadwal ini.");
    }
    const [existing] = await db
      .select()
      .from(journals)
      .where(and(eq(journals.scheduleId, scheduleId), eq(journals.date, date)))
      .limit(1);
    const materiParsed = journalInputSchema.safeParse({ materi: body.materi });
    if (!materiParsed.success) {
      throw new ApiError(400, firstZodError(materiParsed.error));
    }
    const materi = materiParsed.data.materi;
    const hasAssessment = body.hasAssessment === true;
    let gradeWeightId: string | null = null;
    let assessmentNameId: string | null = null;
    if (hasAssessment) {
      const weightId = String(body.gradeWeightId ?? "");
      if (!isUuid(weightId)) {
        throw new ApiError(
          400,
          "Pilih bobot nilai. Bila daftar kosong, tambahkan dulu di menu Bobot Nilai.",
        );
      }
      const [weight] = await db
        .select({ id: gradeWeights.id, subjectId: gradeWeights.subjectId })
        .from(gradeWeights)
        .where(eq(gradeWeights.id, weightId))
        .limit(1);
      if (!weight) {
        throw new ApiError(
          400,
          "Bobot nilai tidak ditemukan. Muat ulang lalu pilih ulang.",
        );
      }
      if (weight.subjectId !== schedule.mapelId) {
        throw new ApiError(
          400,
          "Bobot nilai tidak sesuai dengan mapel jadwal ini. Pilih ulang bobot nilai.",
        );
      }
      gradeWeightId = weight.id;
      const rawNameId = body.assessmentNameId;
      const nameId =
        rawNameId === null || rawNameId === undefined
          ? ""
          : String(rawNameId);
      if (nameId.length > 0) {
        if (!isUuid(nameId)) {
          throw new ApiError(400, "Nama penilaian tidak valid.");
        }
        const [nameRow] = await db
          .select({
            id: assessmentNames.id,
            gradeWeightId: assessmentNames.gradeWeightId,
          })
          .from(assessmentNames)
          .where(eq(assessmentNames.id, nameId))
          .limit(1);
        if (!nameRow) {
          throw new ApiError(
            400,
            "Nama penilaian tidak ditemukan. Muat ulang lalu pilih ulang.",
          );
        }
        if (nameRow.gradeWeightId !== weight.id) {
          throw new ApiError(
            400,
            "Nama penilaian tidak termasuk bobot nilai yang dipilih.",
          );
        }
        assessmentNameId = nameRow.id;
      } else if (
        existing &&
        existing.gradeWeightId === weight.id &&
        existing.assessmentNameId
      ) {
        assessmentNameId = existing.assessmentNameId;
      } else {
        assessmentNameId = null;
      }
    }
    const classStudents = await db
      .select({ id: students.id, name: students.name })
      .from(students)
      .where(eq(students.classroomId, schedule.classroomId));
    const allowed = new Map(classStudents.map((s) => [s.id, s.name]));
    const rawScores = Array.isArray(body.scores) ? body.scores : [];
    const scoreRows: { studentId: string; score: number }[] = [];
    for (const raw of rawScores) {
      if (!raw || typeof raw !== "object") continue;
      const rec = raw as Record<string, unknown>;
      const studentId = String(rec.studentId ?? "");
      if (!allowed.has(studentId)) continue;
      if (rec.score === null || rec.score === undefined || rec.score === "") {
        continue;
      }
      const value = Number(rec.score);
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        throw new ApiError(
          400,
          `Nilai ${allowed.get(studentId)} harus berupa angka 0–100.`,
        );
      }
      scoreRows.push({
        studentId,
        score: Math.round(value * 100) / 100,
      });
    }
    if (hasAssessment && scoreRows.length === 0) {
      throw new ApiError(
        400,
        "Isi minimal satu nilai, atau matikan pilihan Ada penilaian.",
      );
    }
    let journalId: string;
    try {
      if (existing) {
        journalId = existing.id;
        const updateJournal = db
          .update(journals)
          .set({
            materi,
            hasAssessment,
            gradeWeightId,
            assessmentNameId,
            teacherId: session.userId,
            updatedAt: new Date(),
          })
          .where(eq(journals.id, journalId));
        if (hasAssessment && scoreRows.length > 0) {
          await db.batch([
            updateJournal,
            db
              .insert(assessments)
              .values(
                scoreRows.map((row) => ({
                  journalId,
                  studentId: row.studentId,
                  score: row.score,
                })),
              )
              .onConflictDoUpdate({
                target: [assessments.journalId, assessments.studentId],
                set: { score: sql`excluded.score`, updatedAt: new Date() },
              }),
            db
              .delete(assessments)
              .where(
                and(
                  eq(assessments.journalId, journalId),
                  notInArray(
                    assessments.studentId,
                    scoreRows.map((row) => row.studentId),
                  ),
                ),
              ),
          ]);
        } else {
          await db.batch([
            updateJournal,
            db.delete(assessments).where(eq(assessments.journalId, journalId)),
          ]);
        }
      } else {
        journalId = crypto.randomUUID();
        const insertJournal = db.insert(journals).values({
          id: journalId,
          scheduleId,
          date,
          materi,
          hasAssessment,
          gradeWeightId,
          assessmentNameId,
          teacherId: session.userId,
        });
        if (hasAssessment && scoreRows.length > 0) {
          await db.batch([
            insertJournal,
            db.insert(assessments).values(
              scoreRows.map((row) => ({
                journalId,
                studentId: row.studentId,
                score: row.score,
              })),
            ),
          ]);
        } else {
          await insertJournal;
        }
      }
    } catch {
      throw new ApiError(
        500,
        "Gagal menyimpan jurnal. Tidak ada perubahan yang tersimpan.",
      );
    }
    return json({ ok: true, journalId });
  }

  if (path === "journals/ai-draft" && method === "POST") {
    const session = await requireApiSession(request);
    const body = await readJson(request);
    const mapel = String(body.mapel ?? "").trim();
    const kelas = String(body.kelas ?? "").trim();
    const topik = String(body.topik ?? "").trim();
    const catatan = String(body.catatan ?? "").trim();
    if (topik.length < 3) {
      throw new ApiError(400, "Tulis dulu topik atau inti kegiatannya.");
    }
    const result = await draftMateri({
      userId: session.userId,
      mapel,
      kelas,
      topik,
      catatan,
    });
    if (!result.ok) throw new ApiError(result.status, result.error);
    return json({ materi: result.materi });
  }

  // ---------------- Assessments ----------------
  if (path === "assessment-names" && method === "GET") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    const taught = isAdmin ? [] : await taughtSubjectIds(session.userId);
    const scopeCond = isAdmin
      ? undefined
      : taught.length
        ? inArray(gradeWeights.subjectId, taught)
        : sql`false`;
    const mapelId = url.searchParams.get("mapelId") ?? "";
    const cond = and(
      scopeCond,
      mapelId && isUuid(mapelId)
        ? eq(gradeWeights.subjectId, mapelId)
        : undefined,
    );
    const [rows, weightRows] = await Promise.all([
      db
        .select({
          id: assessmentNames.id,
          name: assessmentNames.name,
          gradeWeightId: assessmentNames.gradeWeightId,
          weightName: gradeWeights.name,
          weight: gradeWeights.weight,
          mapel: subjects.mapel,
          used: count(journals.id),
        })
        .from(assessmentNames)
        .innerJoin(
          gradeWeights,
          eq(assessmentNames.gradeWeightId, gradeWeights.id),
        )
        .innerJoin(subjects, eq(gradeWeights.subjectId, subjects.id))
        .leftJoin(journals, eq(journals.assessmentNameId, assessmentNames.id))
        .where(cond)
        .groupBy(
          assessmentNames.id,
          assessmentNames.name,
          assessmentNames.gradeWeightId,
          gradeWeights.name,
          gradeWeights.weight,
          subjects.mapel,
        )
        .orderBy(
          asc(subjects.mapel),
          desc(gradeWeights.weight),
          asc(gradeWeights.name),
          asc(assessmentNames.name),
        ),
      db
        .select({
          id: gradeWeights.id,
          subjectId: gradeWeights.subjectId,
          mapel: subjects.mapel,
          name: gradeWeights.name,
          weight: gradeWeights.weight,
        })
        .from(gradeWeights)
        .innerJoin(subjects, eq(gradeWeights.subjectId, subjects.id))
        .where(scopeCond)
        .orderBy(
          asc(subjects.mapel),
          asc(gradeWeights.createdAt),
          asc(gradeWeights.name),
        ),
    ]);
    return json({
      items: rows.map((row) => ({ ...row, used: Number(row.used) })),
      weights: weightRows,
    });
  }

  if (path === "assessment-names" && method === "POST") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    const body = await readJson(request);
    const parsed = assessmentNameSchema.safeParse({
      name: body.name,
      gradeWeightId: body.gradeWeightId,
    });
    if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
    const { name, gradeWeightId } = parsed.data;
    const [weight] = await db
      .select({ id: gradeWeights.id, subjectId: gradeWeights.subjectId })
      .from(gradeWeights)
      .where(eq(gradeWeights.id, gradeWeightId))
      .limit(1);
    if (!weight) throw new ApiError(404, "Bobot nilai tidak ditemukan.");
    if (!isAdmin) {
      const taught = await taughtSubjectIds(session.userId);
      if (!taught.includes(weight.subjectId)) {
        throw new ApiError(
          403,
          "Anda hanya bisa membuat nama penilaian untuk mapel yang Anda ajarkan.",
        );
      }
    }
    const [duplicate] = await db
      .select({ id: assessmentNames.id })
      .from(assessmentNames)
      .where(
        and(
          eq(assessmentNames.gradeWeightId, gradeWeightId),
          sql`lower(${assessmentNames.name}) = lower(${name})`,
        ),
      )
      .limit(1);
    if (duplicate) {
      throw new ApiError(409, "Nama penilaian sudah ada pada bobot nilai ini.");
    }
    const [created] = await db
      .insert(assessmentNames)
      .values({ name, gradeWeightId })
      .returning({ id: assessmentNames.id });
    return json({ item: { id: created.id, name, gradeWeightId } }, 201);
  }

  if (head === "assessment-names" && segments.length === 2 && method === "PUT") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    const body = await readJson(request);
    const parsed = assessmentNameSchema.safeParse({
      name: body.name,
      gradeWeightId: body.gradeWeightId,
    });
    if (!parsed.success) throw new ApiError(400, firstZodError(parsed.error));
    const { name, gradeWeightId } = parsed.data;
    const [existing] = await db
      .select()
      .from(assessmentNames)
      .where(eq(assessmentNames.id, id))
      .limit(1);
    if (!existing) throw new ApiError(404, "Nama penilaian tidak ditemukan.");
    if (!isAdmin) {
      const taught = await taughtSubjectIds(session.userId);
      const weightIds = [...new Set([existing.gradeWeightId, gradeWeightId])];
      const weightRows = await db
        .select({ id: gradeWeights.id, subjectId: gradeWeights.subjectId })
        .from(gradeWeights)
        .where(inArray(gradeWeights.id, weightIds));
      const allowed =
        weightRows.length === weightIds.length &&
        weightRows.every((w) => taught.includes(w.subjectId));
      if (!allowed) {
        throw new ApiError(
          403,
          "Anda hanya bisa mengelola nama penilaian untuk mapel yang Anda ajarkan.",
        );
      }
    }
    if (existing.gradeWeightId !== gradeWeightId) {
      const [used] = await db
        .select({ total: count() })
        .from(journals)
        .where(eq(journals.assessmentNameId, id));
      if (Number(used?.total ?? 0) > 0) {
        throw new ApiError(
          400,
          "Penilaian ini sudah dipakai di jurnal. Bobot nilainya tidak bisa dipindah; ubah nama saja atau ganti dulu penilaian di jurnal terkait.",
        );
      }
    }
    const [duplicate] = await db
      .select({ id: assessmentNames.id })
      .from(assessmentNames)
      .where(
        and(
          eq(assessmentNames.gradeWeightId, gradeWeightId),
          sql`lower(${assessmentNames.name}) = lower(${name})`,
        ),
      )
      .limit(1);
    if (duplicate && duplicate.id !== id) {
      throw new ApiError(409, "Nama penilaian sudah ada pada bobot nilai ini.");
    }
    const updated = await db
      .update(assessmentNames)
      .set({ name, gradeWeightId, updatedAt: new Date() })
      .where(eq(assessmentNames.id, id))
      .returning({ id: assessmentNames.id });
    if (updated.length === 0) {
      throw new ApiError(404, "Nama penilaian tidak ditemukan.");
    }
    return json({ item: { id, name, gradeWeightId } });
  }

  if (head === "assessment-names" && segments.length === 2 && method === "DELETE") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    if (!isUuid(id)) throw new ApiError(400, "Data tidak valid.");
    if (!isAdmin) {
      const [row] = await db
        .select({ subjectId: gradeWeights.subjectId })
        .from(assessmentNames)
        .innerJoin(gradeWeights, eq(assessmentNames.gradeWeightId, gradeWeights.id))
        .where(eq(assessmentNames.id, id))
        .limit(1);
      if (!row) throw new ApiError(404, "Nama penilaian tidak ditemukan.");
      const taught = await taughtSubjectIds(session.userId);
      if (!taught.includes(row.subjectId)) {
        throw new ApiError(
          403,
          "Anda hanya bisa mengelola nama penilaian untuk mapel yang Anda ajarkan.",
        );
      }
    }
    const [used] = await db
      .select({ total: count() })
      .from(journals)
      .where(eq(journals.assessmentNameId, id));
    const usedCount = Number(used?.total ?? 0);
    if (usedCount > 0) {
      throw new ApiError(
        409,
        `Nama penilaian masih dipakai di ${usedCount} jurnal. Ganti penilaian di jurnal tersebut dulu sebelum menghapus.`,
      );
    }
    const removed = await db
      .delete(assessmentNames)
      .where(eq(assessmentNames.id, id))
      .returning({ id: assessmentNames.id });
    if (removed.length === 0) {
      throw new ApiError(404, "Nama penilaian tidak ditemukan.");
    }
    return json({ ok: true });
  }

  if (path === "assessments" && method === "GET") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    const { page, pageSize, offset } = pagingFrom(url);
    const today = todayISO();
    const fromRaw = url.searchParams.get("from");
    const toRaw = url.searchParams.get("to");
    const from = isValidDate(fromRaw) ? fromRaw : monthStartISO(today);
    const to = isValidDate(toRaw) ? toRaw : today;
    const classroomId = isAdmin && isUuid(url.searchParams.get("classroomId"))
      ? (url.searchParams.get("classroomId") as string)
      : undefined;
    const mapelId = isAdmin && isUuid(url.searchParams.get("mapelId"))
      ? (url.searchParams.get("mapelId") as string)
      : undefined;
    const conds = [
      eq(journals.hasAssessment, true),
      gte(journals.date, from),
      lte(journals.date, to),
    ];
    if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
    if (classroomId) conds.push(eq(schedules.classroomId, classroomId));
    if (mapelId) conds.push(eq(schedules.mapelId, mapelId));
    const where = and(...conds);

    const [scoreRow] = await db
      .select({
        totalPenilaian: sql<number>`count(distinct ${journals.id})`.mapWith(Number),
        totalNilai: count(assessments.id),
        rata: avg(assessments.score),
        tertinggi: max(assessments.score),
        terendah: min(assessments.score),
      })
      .from(assessments)
      .innerJoin(journals, eq(assessments.journalId, journals.id))
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .where(where);
    const total = Number(scoreRow?.totalPenilaian ?? 0);

    const rawRows = await db
      .select({
        id: journals.id,
        scheduleId: journals.scheduleId,
        date: journals.date,
        materi: journals.materi,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        teacherName: users.name,
        assessmentName: assessmentNames.name,
        weightName: gradeWeights.name,
        weight: gradeWeights.weight,
        jumlah: count(assessments.id),
        rata: avg(assessments.score),
        tertinggi: max(assessments.score),
        terendah: min(assessments.score),
      })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(journals.teacherId, users.id))
      .innerJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
      .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
      .innerJoin(assessments, eq(assessments.journalId, journals.id))
      .where(where)
      .groupBy(
        journals.id,
        schedules.id,
        subjects.id,
        classes.id,
        users.name,
        assessmentNames.id,
        assessmentNames.name,
        gradeWeights.id,
        gradeWeights.name,
        gradeWeights.weight,
      )
      .orderBy(desc(journals.date), asc(schedules.jamKe), ...classNaturalOrder())
      .limit(pageSize)
      .offset(offset);

    return json({
      stats: {
        total,
        studentsScored: Number(scoreRow?.totalNilai ?? 0),
        averageScore:
          scoreRow?.rata != null ? Number(scoreRow.rata) : null,
        highestScore:
          scoreRow?.tertinggi != null ? Number(scoreRow.tertinggi) : null,
        lowestScore:
          scoreRow?.terendah != null ? Number(scoreRow.terendah) : null,
      },
      items: rawRows.map((row) => ({
        id: row.id,
        scheduleId: row.scheduleId,
        date: row.date,
        hari: row.hari,
        jamKe: row.jamKe,
        jamMulai: row.jamMulai.slice(0, 5),
        jamSelesai: row.jamSelesai.slice(0, 5),
        mapel: row.mapel,
        classroom: row.classroom,
        teacherName: row.teacherName,
        materi: row.materi,
        assessmentName: row.assessmentName ?? null,
        weightName: row.weightName,
        weight: row.weight,
        jumlah: Number(row.jumlah),
        tertinggi: row.tertinggi != null ? Number(row.tertinggi) : null,
        terendah: row.terendah != null ? Number(row.terendah) : null,
        rata: row.rata != null ? Number(row.rata) : null,
      })),
      ...pagingMeta(total, page, pageSize),
    });
  }

  if (path === "assessments/entry" && method === "GET") {
    const session = await requireApiSession(request);
    const journalId = url.searchParams.get("journalId") ?? "";
    if (!isUuid(journalId)) throw new ApiError(404, "Penilaian tidak ditemukan.");
    const [row] = await db
      .select({
        id: journals.id,
        date: journals.date,
        materi: journals.materi,
        classroomId: schedules.classroomId,
        scheduleTeacherId: schedules.teacherId,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        assessmentName: assessmentNames.name,
        weightName: gradeWeights.name,
        weight: gradeWeights.weight,
      })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .innerJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
      .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
      .where(and(eq(journals.id, journalId), eq(journals.hasAssessment, true)))
      .limit(1);
    if (!row) throw new ApiError(404, "Penilaian tidak ditemukan.");
    if (session.role !== "admin" && row.scheduleTeacherId !== session.userId) {
      throw new ApiError(403, "Anda tidak memiliki akses ke penilaian ini.");
    }
    const [studentRows, scoreRows] = await Promise.all([
      db
        .select({ id: students.id, name: students.name, nis: students.nis })
        .from(students)
        .where(eq(students.classroomId, row.classroomId))
        .orderBy(asc(students.name)),
      db
        .select({ studentId: assessments.studentId, score: assessments.score })
        .from(assessments)
        .where(eq(assessments.journalId, row.id)),
    ]);
    const scoreMap = new Map(
      scoreRows.map((s) => [s.studentId, s.score === null ? null : Number(s.score)]),
    );
    return json({
      journal: {
        id: row.id,
        title: `Nilai ${row.assessmentName ?? row.weightName} (${formatPercent(row.weight)})`,
        mapel: row.mapel,
        classroom: row.classroom,
        date: row.date,
        hari: row.hari,
        jamKe: row.jamKe,
        jamMulai: row.jamMulai.slice(0, 5),
        jamSelesai: row.jamSelesai.slice(0, 5),
        assessmentName: row.assessmentName ?? null,
        weightName: row.weightName,
        weight: row.weight,
      },
      students: studentRows.map((student) => ({
        ...student,
        score: scoreMap.get(student.id) ?? null,
      })),
    });
  }

  if (path === "assessments/entry" && method === "POST") {
    const session = await requireApiSession(request);
    const body = await readJson(request);
    const journalId = String(body.journalId ?? "");
    if (!isUuid(journalId)) throw new ApiError(404, "Penilaian tidak ditemukan.");
    const [row] = await db
      .select({
        id: journals.id,
        classroomId: schedules.classroomId,
        scheduleTeacherId: schedules.teacherId,
      })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .where(and(eq(journals.id, journalId), eq(journals.hasAssessment, true)))
      .limit(1);
    if (!row) throw new ApiError(404, "Penilaian tidak ditemukan.");
    if (session.role !== "admin" && row.scheduleTeacherId !== session.userId) {
      throw new ApiError(403, "Anda tidak memiliki akses ke penilaian ini.");
    }
    const classStudents = await db
      .select({ id: students.id, name: students.name })
      .from(students)
      .where(eq(students.classroomId, row.classroomId));
    const allowed = new Map(classStudents.map((s) => [s.id, s.name]));
    const rawScores = Array.isArray(body.scores) ? body.scores : [];
    const scoreRows: { studentId: string; score: number }[] = [];
    for (const raw of rawScores) {
      if (!raw || typeof raw !== "object") continue;
      const rec = raw as Record<string, unknown>;
      const studentId = String(rec.studentId ?? "");
      if (!allowed.has(studentId)) continue;
      if (rec.score === null || rec.score === undefined || rec.score === "") {
        continue;
      }
      const value = Number(rec.score);
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        throw new ApiError(
          400,
          `Nilai ${allowed.get(studentId)} harus berupa angka 0–100.`,
        );
      }
      scoreRows.push({
        studentId,
        score: Math.round(value * 100) / 100,
      });
    }
    if (scoreRows.length === 0) throw new ApiError(400, "Isi minimal satu nilai.");
    try {
      await db.batch([
        db
          .insert(assessments)
          .values(
            scoreRows.map((s) => ({
              journalId,
              studentId: s.studentId,
              score: s.score,
            })),
          )
          .onConflictDoUpdate({
            target: [assessments.journalId, assessments.studentId],
            set: { score: sql`excluded.score`, updatedAt: new Date() },
          }),
        db
          .delete(assessments)
          .where(
            and(
              eq(assessments.journalId, journalId),
              notInArray(
                assessments.studentId,
                scoreRows.map((s) => s.studentId),
              ),
            ),
          ),
        db
          .update(journals)
          .set({ updatedAt: new Date() })
          .where(eq(journals.id, journalId)),
      ]);
    } catch {
      throw new ApiError(
        500,
        "Gagal menyimpan nilai. Tidak ada perubahan yang tersimpan.",
      );
    }
    return json({ ok: true });
  }

  if (path === "assessments/rekap" && method === "GET") {
    const session = await requireApiSession(request);
    const isAdmin = session.role === "admin";
    const today = todayISO();
    const fromRaw = url.searchParams.get("from");
    const toRaw = url.searchParams.get("to");
    const from = isValidDate(fromRaw) ? fromRaw : monthStartISO(today);
    const to = isValidDate(toRaw) ? toRaw : today;
    const classroomId = isAdmin && isUuid(url.searchParams.get("classroomId"))
      ? (url.searchParams.get("classroomId") as string)
      : undefined;
    const mapelId = isAdmin && isUuid(url.searchParams.get("mapelId"))
      ? (url.searchParams.get("mapelId") as string)
      : undefined;
    const conds = [
      eq(journals.hasAssessment, true),
      gte(journals.date, from),
      lte(journals.date, to),
    ];
    if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
    if (classroomId) conds.push(eq(schedules.classroomId, classroomId));
    if (mapelId) conds.push(eq(schedules.mapelId, mapelId));

    const scoreRows = await db
      .select({
        classId: classes.id,
        classroom: classes.classroom,
        studentId: students.id,
        studentName: students.name,
        journalId: journals.id,
        date: journals.date,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        mapel: subjects.mapel,
        assessmentName: assessmentNames.name,
        weightName: gradeWeights.name,
        weight: gradeWeights.weight,
        score: assessments.score,
      })
      .from(assessments)
      .innerJoin(journals, eq(assessments.journalId, journals.id))
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .innerJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
      .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
      .innerJoin(students, eq(assessments.studentId, students.id))
      .where(and(...conds))
      .orderBy(asc(journals.date), asc(schedules.jamKe), asc(students.name));

    const classIds = [...new Set(scoreRows.map((r) => r.classId))];
    const classStudents = classIds.length
      ? await db
          .select({
            id: students.id,
            name: students.name,
            classroomId: students.classroomId,
          })
          .from(students)
          .where(inArray(students.classroomId, classIds))
          .orderBy(asc(students.name))
      : [];
    const studentsByClass = new Map<string, { id: string; name: string }[]>();
    for (const s of classStudents) {
      if (!s.classroomId) continue;
      const list = studentsByClass.get(s.classroomId) ?? [];
      list.push({ id: s.id, name: s.name });
      studentsByClass.set(s.classroomId, list);
    }

    const rowsByClass = new Map<string, typeof scoreRows>();
    for (const row of scoreRows) {
      const list = rowsByClass.get(row.classId) ?? [];
      list.push(row);
      rowsByClass.set(row.classId, list);
    }

    const sections = classIds
      .map((classId) => {
        const rows = rowsByClass.get(classId) ?? [];
        const classroom = rows[0]?.classroom ?? "";
        const instanceMap = new Map<
          string,
          {
            journalId: string;
            date: string;
            hari: string;
            jamKe: number;
            mapel: string;
            assessmentName: string | null;
            weightName: string;
            weight: number;
          }
        >();
        for (const row of rows) {
          if (!instanceMap.has(row.journalId)) {
            instanceMap.set(row.journalId, {
              journalId: row.journalId,
              date: row.date,
              hari: row.hari,
              jamKe: row.jamKe,
              mapel: row.mapel,
              assessmentName: row.assessmentName,
              weightName: row.weightName,
              weight: row.weight,
            });
          }
        }
        const sortedInstances = [...instanceMap.values()].sort(
          (a, b) =>
            b.weight - a.weight ||
            a.weightName.localeCompare(b.weightName) ||
            a.date.localeCompare(b.date) ||
            a.jamKe - b.jamKe ||
            a.mapel.localeCompare(b.mapel),
        );
        const perGroupCount = new Map<string, number>();
        const columns = sortedInstances.map((inst) => {
          const seq = (perGroupCount.get(inst.weightName) ?? 0) + 1;
          if (!inst.assessmentName) perGroupCount.set(inst.weightName, seq);
          return {
            journalId: inst.journalId,
            label: inst.assessmentName ?? `${inst.weightName} ${seq}`,
            group: inst.weightName,
            weight: inst.weight,
            date: inst.date,
            mapel: inst.mapel,
            assessmentName: inst.assessmentName,
            weightName: inst.weightName,
          };
        });
        const scoreMap = new Map<string, number>();
        for (const row of rows) {
          if (row.score != null) {
            scoreMap.set(`${row.journalId}|${row.studentId}`, Number(row.score));
          }
        }
        const studentRows = studentsByClass.get(classId) ?? [];
        return {
          classId,
          classroom,
          columns,
          rows: studentRows.map((student) => {
            const scores = columns.map(
              (col) => scoreMap.get(`${col.journalId}|${student.id}`) ?? null,
            );
            const filled = scores.filter((v): v is number => v != null);
            return {
              studentId: student.id,
              name: student.name,
              scores,
              average:
                filled.length > 0
                  ? filled.reduce((a, b) => a + b, 0) / filled.length
                  : null,
            };
          }),
        };
      })
      .sort((a, b) => classSortCompare(a.classroom, b.classroom));

    return json({ sections });
  }

  return null;
}
