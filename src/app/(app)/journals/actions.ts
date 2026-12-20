"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  assessments,
  gradeWeights,
  journals,
  schedules,
  students,
} from "@/lib/db/schema";
import {
  attendanceSessionSchema,
  journalAssessmentSchema,
  journalInputSchema,
} from "@/lib/validations";

export type JournalActionState = { ok?: boolean; error?: string } | null;

export async function saveJournal(
  _prev: JournalActionState,
  formData: FormData,
): Promise<JournalActionState> {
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
  if (hasAssessment) {
    const weightParsed = journalAssessmentSchema.safeParse({
      gradeWeightId: formData.get("gradeWeightId"),
    });
    if (!weightParsed.success) {
      return {
        error:
          "Pilih jenis penilaian. Bila daftar kosong, tambahkan dulu di menu Bobot Nilai.",
      };
    }
    const [weight] = await db
      .select({ id: gradeWeights.id, subjectId: gradeWeights.subjectId })
      .from(gradeWeights)
      .where(eq(gradeWeights.id, weightParsed.data.gradeWeightId))
      .limit(1);
    if (!weight) {
      return {
        error: "Jenis penilaian tidak ditemukan. Muat ulang halaman lalu pilih ulang.",
      };
    }
    if (weight.subjectId !== schedule.mapelId) {
      return {
        error:
          "Jenis penilaian tidak sesuai dengan mapel jadwal ini. Pilih ulang jenis penilaian.",
      };
    }
    gradeWeightId = weight.id;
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
      return {
        error: `Nilai ${student.name} harus berupa angka 0–100.`,
      };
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
    .where(
      and(eq(journals.scheduleId, scheduleId), eq(journals.date, date)),
    )
    .limit(1);

  let journalId: string;
  try {
    if (existing) {
      await db
        .update(journals)
        .set({
          materi,
          hasAssessment,
          gradeWeightId,
          teacherId: session.userId,
          updatedAt: new Date(),
        })
        .where(eq(journals.id, existing.id));
      journalId = existing.id;
    } else {
      const [created] = await db
        .insert(journals)
        .values({
          scheduleId,
          date,
          materi,
          hasAssessment,
          gradeWeightId,
          teacherId: session.userId,
        })
        .returning({ id: journals.id });
      journalId = created.id;
    }

    await db.delete(assessments).where(eq(assessments.journalId, journalId));
    if (hasAssessment && scoreRows.length > 0) {
      await db.insert(assessments).values(
        scoreRows.map((row) => ({
          journalId,
          studentId: row.studentId,
          score: row.score,
        })),
      );
    }
  } catch {
    return { error: "Gagal menyimpan jurnal." };
  }

  revalidatePath("/journals");
  return { ok: true };
}
