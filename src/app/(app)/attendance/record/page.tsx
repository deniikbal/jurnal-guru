import Link from "next/link";
import { redirect } from "next/navigation";
import { UsersRound } from "lucide-react";
import { and, asc, eq } from "drizzle-orm";
import { isUuid } from "@/lib/ids";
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
import { formatDateID, formatTime, todayISO } from "@/lib/format";
import { AttendanceForm } from "@/components/attendance-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

type SearchParams = {
  scheduleId?: string;
  date?: string;
};

export default async function AttendanceRecordPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const sp = await searchParams;

  if (!isUuid(sp.scheduleId)) redirect("/attendance");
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

  if (!schedule) redirect("/attendance");
  if (session.role !== "admin" && schedule.teacherId !== session.userId) {
    redirect("/attendance");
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
          eq(attendances.date, date),
        ),
      ),
  ]);

  const existing: Record<string, { status: string; notes: string | null }> =
    {};
  for (const row of existingRows) {
    existing[row.studentId] = { status: row.status, notes: row.notes };
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Catat Kehadiran</h1>
          <p className="text-xs text-muted-foreground">
            {formatDateID(date)} • {schedule.hari} jam ke-{schedule.jamKe} (
            {formatTime(schedule.jamMulai)}–
            {formatTime(schedule.jamSelesai)}) • {schedule.mapel} •{" "}
            {schedule.classroom}
            {schedule.teacherName ? ` • ${schedule.teacherName}` : ""}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/attendance">Kembali</Link>
        </Button>
      </div>

      {studentRows.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <Empty className="rounded-md border-0 py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersRound aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>
                  Belum ada siswa di kelas {schedule.classroom}
                </EmptyTitle>
                <EmptyDescription>
                  <Link href="/students" className="font-medium">
                    Tambahkan siswa
                  </Link>{" "}
                  terlebih dahulu agar kehadiran bisa dicatat.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <AttendanceForm
          scheduleId={schedule.id}
          date={date}
          students={studentRows}
          existing={existing}
        />
      )}
    </div>
  );
}
