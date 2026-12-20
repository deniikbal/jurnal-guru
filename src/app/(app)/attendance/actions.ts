"use server";

import { and, asc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  attendances,
  classes,
  schedules,
  students,
  subjects,
  users,
} from "@/lib/db/schema";
import { formatTime } from "@/lib/format";
import {
  attendanceSessionSchema,
  attendanceStatusSchema,
} from "@/lib/validations";

export type AttendanceSessionPayload =
  | {
      students: { id: string; name: string; nis: string }[];
      existing: Record<string, { status: string; notes: string | null }>;
      meta: {
        hari: string;
        jamKe: number;
        jamMulai: string;
        jamSelesai: string;
        mapel: string;
        classroom: string;
        teacherName: string | null;
      };
    }
  | { error: string };

export async function getAttendanceSession(
  scheduleId: string,
  date: string,
): Promise<AttendanceSessionPayload> {
  const session = await requireSession();

  const parsed = attendanceSessionSchema.safeParse({ scheduleId, date });
  if (!parsed.success) {
    return { error: "Jadwal atau tanggal tidak valid." };
  }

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

  if (!schedule) return { error: "Jadwal tidak ditemukan." };
  if (session.role !== "admin" && schedule.teacherId !== session.userId) {
    return { error: "Anda tidak memiliki akses ke jadwal ini." };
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

  const existing: Record<string, { status: string; notes: string | null }> =
    {};
  for (const row of existingRows) {
    existing[row.studentId] = { status: row.status, notes: row.notes };
  }

  return {
    students: studentRows,
    existing,
    meta: {
      hari: schedule.hari,
      jamKe: schedule.jamKe,
      jamMulai: formatTime(schedule.jamMulai),
      jamSelesai: formatTime(schedule.jamSelesai),
      mapel: schedule.mapel,
      classroom: schedule.classroom,
      teacherName: schedule.teacherName,
    },
  };
}

export async function saveAttendance(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const session = await requireSession();

  const parsed = attendanceSessionSchema.safeParse({
    scheduleId: formData.get("scheduleId"),
    date: formData.get("date"),
  });
  if (!parsed.success) {
    return { error: "Jadwal atau tanggal tidak valid." };
  }
  const { scheduleId, date } = parsed.data;

  const [schedule] = await db
    .select()
    .from(schedules)
    .where(eq(schedules.id, scheduleId))
    .limit(1);
  if (!schedule) return { error: "Jadwal tidak ditemukan." };

  if (session.role !== "admin" && schedule.teacherId !== session.userId) {
    return { error: "Anda tidak memiliki akses ke jadwal ini." };
  }

  const classStudents = await db
    .select()
    .from(students)
    .where(eq(students.classroomId, schedule.classroomId));
  if (classStudents.length === 0) {
    return { error: "Belum ada siswa di kelas ini." };
  }

  const rows = [];
  for (const student of classStudents) {
    const statusParsed = attendanceStatusSchema.safeParse(
      String(formData.get(`status_${student.id}`) ?? "Hadir"),
    );
    if (!statusParsed.success) continue;
    const notesRaw = String(formData.get(`notes_${student.id}`) ?? "")
      .trim()
      .slice(0, 300);
    rows.push({
      scheduleId,
      studentId: student.id,
      date,
      status: statusParsed.data,
      notes: notesRaw ? notesRaw : null,
      recordedBy: session.userId,
    });
  }

  if (rows.length === 0) {
    return { error: "Data siswa tidak lengkap." };
  }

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

  revalidatePath("/attendance");
  return { ok: true };
}
