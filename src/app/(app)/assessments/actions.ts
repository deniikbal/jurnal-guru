"use server";

import { and, asc, eq, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  assessments,
  classes,
  gradeWeights,
  journals,
  schedules,
  students,
  subjects,
} from "@/lib/db/schema";
import { formatTime } from "@/lib/format";
import { isUuid } from "@/lib/ids";

export type AssessmentEntryPayload =
  | {
      meta: {
        weightName: string;
        weight: number;
        mapel: string;
        classroom: string;
        date: string;
        hari: string;
        jamKe: number;
        jamMulai: string;
        jamSelesai: string;
        materi: string;
      };
      students: {
        id: string;
        name: string;
        nis: string;
        score: number | null;
      }[];
    }
  | { error: string };

export async function getAssessmentEntry(
  journalId: string,
): Promise<AssessmentEntryPayload> {
  const session = await requireSession();
  if (!isUuid(journalId)) {
    return { error: "Penilaian tidak ditemukan." };
  }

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
      weightName: gradeWeights.name,
      weight: gradeWeights.weight,
    })
    .from(journals)
    .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
    .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .innerJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
    .where(and(eq(journals.id, journalId), eq(journals.hasAssessment, true)))
    .limit(1);

  if (!row) return { error: "Penilaian tidak ditemukan." };
  if (session.role !== "admin" && row.scheduleTeacherId !== session.userId) {
    return { error: "Anda tidak memiliki akses ke penilaian ini." };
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
    scoreRows.map((s) => [
      s.studentId,
      s.score === null ? null : Number(s.score),
    ]),
  );

  return {
    meta: {
      weightName: row.weightName,
      weight: row.weight,
      mapel: row.mapel,
      classroom: row.classroom,
      date: row.date,
      hari: row.hari,
      jamKe: row.jamKe,
      jamMulai: formatTime(row.jamMulai),
      jamSelesai: formatTime(row.jamSelesai),
      materi: row.materi,
    },
    students: studentRows.map((student) => ({
      ...student,
      score: scoreMap.get(student.id) ?? null,
    })),
  };
}

export async function saveAssessmentScores(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const session = await requireSession();
  const journalId = String(formData.get("journalId") ?? "");
  if (!isUuid(journalId)) {
    return { error: "Penilaian tidak ditemukan." };
  }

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

  if (!row) return { error: "Penilaian tidak ditemukan." };
  if (session.role !== "admin" && row.scheduleTeacherId !== session.userId) {
    return { error: "Anda tidak memiliki akses ke penilaian ini." };
  }

  const classStudents = await db
    .select()
    .from(students)
    .where(eq(students.classroomId, row.classroomId));

  const scoreRows: { studentId: string; score: number }[] = [];
  for (const student of classStudents) {
    const raw = String(formData.get(`score_${student.id}`) ?? "")
      .trim()
      .replace(",", ".");
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      return { error: `Nilai ${student.name} harus berupa angka 0–100.` };
    }
    scoreRows.push({
      studentId: student.id,
      score: Math.round(value * 100) / 100,
    });
  }

  if (scoreRows.length === 0) {
    return { error: "Isi minimal satu nilai." };
  }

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
          set: {
            score: sql`excluded.score`,
            updatedAt: new Date(),
          },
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
    return {
      error: "Gagal menyimpan nilai. Tidak ada perubahan yang tersimpan.",
    };
  }

  revalidatePath("/assessments");
  revalidatePath("/journals");
  return { ok: true };
}
