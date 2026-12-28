"use server";

import { and, asc, eq, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { draftMateri } from "@/lib/ai";
import { db } from "@/lib/db";
import {
  assessmentNames,
  assessments,
  classes,
  gradeWeights,
  journals,
  schedules,
  students,
  subjects,
  users,
} from "@/lib/db/schema";
import { formatTime } from "@/lib/format";
import {
  attendanceSessionSchema,
  journalAssessmentSchema,
  journalInputSchema,
} from "@/lib/validations";

export type JournalExisting = {
  materi: string;
  hasAssessment: boolean;
  gradeWeightId: string | null;
  assessmentNameId: string | null;
  scores: Record<string, number | null>;
};

export type JournalSessionPayload =
  | {
      meta: {
        hari: string;
        jamKe: number;
        jamMulai: string;
        jamSelesai: string;
        mapel: string;
        classroom: string;
        teacherName: string | null;
      };
      students: { id: string; name: string; nis: string }[];
      weights: { id: string; name: string; weight: number }[];
      assessmentNames: { id: string; gradeWeightId: string; name: string }[];
      existing: JournalExisting | null;
    }
  | { error: string };

export async function getJournalSession(
  scheduleId: string,
  date: string,
): Promise<JournalSessionPayload> {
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

  if (!schedule) return { error: "Jadwal tidak ditemukan." };
  if (session.role !== "admin" && schedule.teacherId !== session.userId) {
    return { error: "Anda tidak memiliki akses ke jadwal ini." };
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
  let existing: JournalExisting | null = null;

  if (existingJournal) {
    const assessmentRows = await db
      .select()
      .from(assessments)
      .where(eq(assessments.journalId, existingJournal.id));
    const scores: Record<string, number | null> = {};
    for (const row of assessmentRows) {
      scores[row.studentId] = row.score;
    }
    existing = {
      materi: existingJournal.materi,
      hasAssessment: existingJournal.hasAssessment,
      gradeWeightId: existingJournal.gradeWeightId,
      assessmentNameId: existingJournal.assessmentNameId,
      scores,
    };
  }

  return {
    meta: {
      hari: schedule.hari,
      jamKe: schedule.jamKe,
      jamMulai: formatTime(schedule.jamMulai),
      jamSelesai: formatTime(schedule.jamSelesai),
      mapel: schedule.mapel,
      classroom: schedule.classroom,
      teacherName: schedule.teacherName,
    },
    students: studentRows,
    weights: weightRows,
    assessmentNames: assessmentNameRows,
    existing,
  };
}

export async function saveJournal(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const session = await requireSession();

  const sessionParsed = attendanceSessionSchema.safeParse({
    scheduleId: formData.get("scheduleId"),
    date: formData.get("date"),
  });
  if (!sessionParsed.success) {
    return { error: "Jadwal atau tanggal tidak valid." };
  }
  const { scheduleId, date } = sessionParsed.data;

  const [schedule] = await db
    .select()
    .from(schedules)
    .where(eq(schedules.id, scheduleId))
    .limit(1);
  if (!schedule) return { error: "Jadwal tidak ditemukan." };
  if (session.role !== "admin" && schedule.teacherId !== session.userId) {
    return { error: "Anda tidak memiliki akses ke jadwal ini." };
  }

  const materiParsed = journalInputSchema.safeParse({
    materi: formData.get("materi"),
  });
  if (!materiParsed.success) {
    return {
      error: materiParsed.error.issues[0]?.message ?? "Materi tidak valid.",
    };
  }
  const materi = materiParsed.data.materi;

  const hasAssessment =
    formData.get("hasAssessment") === "on" ||
    formData.get("hasAssessment") === "true";

  let gradeWeightId: string | null = null;
  let assessmentNameId: string | null = null;
  if (hasAssessment) {
    const assessmentParsed = journalAssessmentSchema.safeParse({
      gradeWeightId: formData.get("gradeWeightId"),
      assessmentNameId: formData.get("assessmentNameId"),
    });
    if (!assessmentParsed.success) {
      return {
        error:
          "Pilih bobot nilai dan nama penilaian. Bila daftar kosong, tambahkan dulu di menu Penilaian atau Bobot Nilai.",
      };
    }
    const [weight] = await db
      .select({ id: gradeWeights.id, subjectId: gradeWeights.subjectId })
      .from(gradeWeights)
      .where(eq(gradeWeights.id, assessmentParsed.data.gradeWeightId))
      .limit(1);
    if (!weight) {
      return {
        error:
          "Bobot nilai tidak ditemukan. Muat ulang halaman lalu pilih ulang.",
      };
    }
    if (weight.subjectId !== schedule.mapelId) {
      return {
        error:
          "Bobot nilai tidak sesuai dengan mapel jadwal ini. Pilih ulang bobot nilai.",
      };
    }
    const [assessmentName] = await db
      .select({
        id: assessmentNames.id,
        gradeWeightId: assessmentNames.gradeWeightId,
      })
      .from(assessmentNames)
      .where(eq(assessmentNames.id, assessmentParsed.data.assessmentNameId))
      .limit(1);
    if (!assessmentName) {
      return {
        error:
          "Nama penilaian tidak ditemukan. Muat ulang halaman lalu pilih ulang.",
      };
    }
    if (assessmentName.gradeWeightId !== weight.id) {
      return {
        error:
          "Nama penilaian tidak termasuk bobot nilai yang dipilih. Pilih ulang nama penilaian.",
      };
    }
    gradeWeightId = weight.id;
    assessmentNameId = assessmentName.id;
  }

  const classStudents = await db
    .select()
    .from(students)
    .where(eq(students.classroomId, schedule.classroomId));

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

  if (hasAssessment && scoreRows.length === 0) {
    return {
      error: "Isi minimal satu nilai, atau matikan pilihan Ada penilaian.",
    };
  }

  const [existing] = await db
    .select()
    .from(journals)
    .where(and(eq(journals.scheduleId, scheduleId), eq(journals.date, date)))
    .limit(1);

  try {
    if (existing) {
      const journalId = existing.id;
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
      const journalId = crypto.randomUUID();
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
    return {
      error: "Gagal menyimpan jurnal. Tidak ada perubahan yang tersimpan.",
    };
  }

  revalidatePath("/journals");
  return { ok: true };
}

export type MateriDraftResult =
  | { ok: true; materi: string }
  | { ok: false; error: string };

export async function draftMateriAction(input: {
  mapel: string;
  kelas: string;
  topik: string;
  catatan?: string;
}): Promise<MateriDraftResult> {
  const session = await requireSession();
  const topik = (input.topik ?? "").trim();
  if (topik.length < 3) {
    return { ok: false, error: "Tulis dulu topik atau inti kegiatannya." };
  }
  const result = await draftMateri({
    userId: session.userId,
    mapel: (input.mapel ?? "").trim(),
    kelas: (input.kelas ?? "").trim(),
    topik,
    catatan: input.catatan,
  });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, materi: result.materi };
}
