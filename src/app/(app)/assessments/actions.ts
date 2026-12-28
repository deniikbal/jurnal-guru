"use server";

import { and, asc, count, eq, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { taughtSubjectIds } from "@/lib/teacher-scope";
import {
  assessmentNames,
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
import { assessmentNameSchema } from "@/lib/validations";

export type AssessmentNameActionState = { ok?: boolean; error?: string } | null;

function revalidateAssessmentPaths() {
  revalidatePath("/assessments");
  revalidatePath("/journals");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
}

export async function saveAssessmentName(
  _prev: AssessmentNameActionState,
  formData: FormData,
): Promise<AssessmentNameActionState> {
  const session = await requireSession();
  const parsed = assessmentNameSchema.safeParse({
    name: formData.get("name"),
    gradeWeightId: formData.get("gradeWeightId"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }
  const { name, gradeWeightId } = parsed.data;
  const idRaw = formData.get("id");
  const id = idRaw && isUuid(String(idRaw)) ? String(idRaw) : null;

  const [weight] = await db
    .select({ id: gradeWeights.id, subjectId: gradeWeights.subjectId })
    .from(gradeWeights)
    .where(eq(gradeWeights.id, gradeWeightId))
    .limit(1);
  if (!weight) {
    return { error: "Bobot nilai tidak ditemukan." };
  }
  if (session.role !== "admin") {
    const taught = await taughtSubjectIds(session.userId);
    if (!taught.includes(weight.subjectId)) {
      return {
        error: "Anda hanya bisa mengelola nama penilaian untuk mapel yang Anda ajarkan.",
      };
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
    return { error: "Nama penilaian sudah ada pada bobot nilai ini." };
  }

  if (id) {
    const [existing] = await db
      .select()
      .from(assessmentNames)
      .where(eq(assessmentNames.id, id))
      .limit(1);
    if (!existing) {
      return { error: "Nama penilaian tidak ditemukan." };
    }
    if (existing.gradeWeightId !== gradeWeightId) {
      const [used] = await db
        .select({ total: count() })
        .from(journals)
        .where(eq(journals.assessmentNameId, id));
      if (Number(used?.total ?? 0) > 0) {
        return {
          error:
            "Penilaian ini sudah dipakai di jurnal. Bobot nilainya tidak bisa dipindah; ubah nama saja atau ganti dulu penilaian di jurnal terkait.",
        };
      }
    }
    try {
      await db
        .update(assessmentNames)
        .set({ gradeWeightId, name, updatedAt: new Date() })
        .where(eq(assessmentNames.id, id));
    } catch {
      return { error: "Gagal menyimpan nama penilaian." };
    }
  } else {
    try {
      await db.insert(assessmentNames).values({ gradeWeightId, name });
    } catch {
      return { error: "Gagal menyimpan nama penilaian." };
    }
  }

  revalidateAssessmentPaths();
  return { ok: true };
}

export async function deleteAssessmentName(
  id: string,
): Promise<{ ok?: boolean; error?: string }> {
  const session = await requireSession();
  if (!isUuid(id)) return { error: "Data tidak valid." };
  if (session.role !== "admin") {
    const [row] = await db
      .select({ subjectId: gradeWeights.subjectId })
      .from(assessmentNames)
      .innerJoin(gradeWeights, eq(assessmentNames.gradeWeightId, gradeWeights.id))
      .where(eq(assessmentNames.id, id))
      .limit(1);
    if (!row) return { error: "Nama penilaian tidak ditemukan." };
    const taught = await taughtSubjectIds(session.userId);
    if (!taught.includes(row.subjectId)) {
      return {
        error: "Anda hanya bisa mengelola nama penilaian untuk mapel yang Anda ajarkan.",
      };
    }
  }
  const [used] = await db
    .select({ total: count() })
    .from(journals)
    .where(eq(journals.assessmentNameId, id));
  const usedCount = Number(used?.total ?? 0);
  if (usedCount > 0) {
    return {
      error: `Nama penilaian masih dipakai di ${usedCount} jurnal. Ganti penilaian di jurnal tersebut dulu sebelum menghapus.`,
    };
  }
  try {
    await db.delete(assessmentNames).where(eq(assessmentNames.id, id));
  } catch {
    return { error: "Gagal menghapus nama penilaian." };
  }
  revalidateAssessmentPaths();
  return { ok: true };
}

export type AssessmentEntryPayload =
  | {
      meta: {
        assessmentName: string | null;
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
      assessmentName: row.assessmentName,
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
