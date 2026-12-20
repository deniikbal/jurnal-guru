import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { isUuid } from "@/lib/ids";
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
import { formatDateID, formatTime, todayISO } from "@/lib/format";
import { JournalForm } from "@/components/journal-form";
import { Button } from "@/components/ui/button";

type SearchParams = {
  scheduleId?: string;
  date?: string;
};

export default async function JournalRecordPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const sp = await searchParams;

  if (!isUuid(sp.scheduleId)) redirect("/journals");
  const date =
    sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayISO();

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
    .where(eq(schedules.id, sp.scheduleId))
    .limit(1);

  if (!schedule) redirect("/journals");
  if (session.role !== "admin" && schedule.teacherId !== session.userId) {
    redirect("/journals");
  }

  const [studentRows, existingRows, weightRows] = await Promise.all([
    db
      .select({ id: students.id, name: students.name, nis: students.nis })
      .from(students)
      .where(eq(students.classroomId, schedule.classroomId))
      .orderBy(asc(students.name)),
    db
      .select()
      .from(journals)
      .where(
        and(
          eq(journals.scheduleId, schedule.id),
          eq(journals.date, date),
        ),
      )
      .limit(1),
    db
      .select({
        id: gradeWeights.id,
        name: gradeWeights.name,
        weight: gradeWeights.weight,
      })
      .from(gradeWeights)
      .where(eq(gradeWeights.subjectId, schedule.mapelId))
      .orderBy(asc(gradeWeights.createdAt), asc(gradeWeights.name)),
  ]);

  const existingJournal = existingRows[0] ?? null;
  const assessmentRows = existingJournal
    ? await db
        .select()
        .from(assessments)
        .where(eq(assessments.journalId, existingJournal.id))
    : [];

  const scores: Record<string, number | null> = {};
  for (const row of assessmentRows) {
    scores[row.studentId] = row.score;
  }

  const existing = existingJournal
    ? {
        materi: existingJournal.materi,
        hasAssessment: existingJournal.hasAssessment,
        gradeWeightId: existingJournal.gradeWeightId,
        scores,
      }
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Isi Jurnal Harian</h1>
          <p className="text-xs text-muted-foreground">
            {formatDateID(date)} • {schedule.hari} jam ke-{schedule.jamKe} (
            {formatTime(schedule.jamMulai)}–
            {formatTime(schedule.jamSelesai)}) • {schedule.mapel} •{" "}
            {schedule.classroom}
            {schedule.teacherName ? ` • ${schedule.teacherName}` : ""}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/journals">Kembali</Link>
        </Button>
      </div>

      <JournalForm
        scheduleId={schedule.id}
        date={date}
        students={studentRows}
        weights={weightRows}
        subjectName={schedule.mapel}
        existing={existing}
      />
    </div>
  );
}
