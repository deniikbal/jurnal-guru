"use server";

import { and, asc, eq } from "drizzle-orm";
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
  users,
} from "@/lib/db/schema";
import { formatTime } from "@/lib/format";
import { isUuid } from "@/lib/ids";

export type AssessmentDetailPayload =
  | {
      meta: {
        date: string;
        hari: string;
        jamKe: number;
        jamMulai: string;
        jamSelesai: string;
        mapel: string;
        classroom: string;
        teacherName: string | null;
        weightName: string;
        weight: number;
        materi: string;
      };
      scores: { id: string; name: string; nis: string; score: number }[];
      stats: {
        count: number;
        avg: number;
        min: number;
        max: number;
      };
    }
  | { error: string };

export async function getAssessmentDetail(
  journalId: string,
): Promise<AssessmentDetailPayload> {
  const session = await requireSession();
  if (!isUuid(journalId)) {
    return { error: "Penilaian tidak ditemukan." };
  }

  const [row] = await db
    .select({
      id: journals.id,
      date: journals.date,
      materi: journals.materi,
      hari: schedules.hari,
      jamKe: schedules.jamKe,
      jamMulai: schedules.jamMulai,
      jamSelesai: schedules.jamSelesai,
      mapel: subjects.mapel,
      classroom: classes.classroom,
      teacherName: users.name,
      weightName: gradeWeights.name,
      weight: gradeWeights.weight,
      scheduleTeacherId: schedules.teacherId,
    })
    .from(journals)
    .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
    .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .leftJoin(users, eq(journals.teacherId, users.id))
    .innerJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
    .where(and(eq(journals.id, journalId), eq(journals.hasAssessment, true)))
    .limit(1);

  if (!row) return { error: "Penilaian tidak ditemukan." };
  if (session.role !== "admin" && row.scheduleTeacherId !== session.userId) {
    return { error: "Anda tidak memiliki akses ke penilaian ini." };
  }

  const scoreRows = await db
    .select({
      id: students.id,
      name: students.name,
      nis: students.nis,
      score: assessments.score,
    })
    .from(assessments)
    .innerJoin(students, eq(assessments.studentId, students.id))
    .where(eq(assessments.journalId, journalId))
    .orderBy(asc(students.name));

  const scores = scoreRows
    .filter((s) => s.score !== null)
    .map((s) => ({
      id: s.id,
      name: s.name,
      nis: s.nis,
      score: Number(s.score),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const values = scores.map((s) => s.score);
  const sum = values.reduce((acc, v) => acc + v, 0);

  return {
    meta: {
      date: row.date,
      hari: row.hari,
      jamKe: row.jamKe,
      jamMulai: formatTime(row.jamMulai),
      jamSelesai: formatTime(row.jamSelesai),
      mapel: row.mapel,
      classroom: row.classroom,
      teacherName: row.teacherName,
      weightName: row.weightName,
      weight: row.weight,
      materi: row.materi,
    },
    scores,
    stats: {
      count: scores.length,
      avg: scores.length ? sum / scores.length : 0,
      min: scores.length ? Math.min(...values) : 0,
      max: scores.length ? Math.max(...values) : 0,
    },
  };
}
