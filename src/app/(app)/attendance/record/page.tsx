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
import { ATTENDANCE_STATUSES } from "@/lib/validations";
import { saveAttendance } from "@/app/(app)/attendance/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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

  const existingByStudent = new Map(
    existingRows.map((row) => [row.studentId, row]),
  );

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
                  Belum ada student di kelas {schedule.classroom}
                </EmptyTitle>
                <EmptyDescription>
                  <Link href="/students" className="font-medium">
                    Tambahkan student
                  </Link>{" "}
                  terlebih dahulu agar kehadiran bisa dicatat.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <form action={saveAttendance} className="space-y-4">
          <input type="hidden" name="scheduleId" value={schedule.id} />
          <input type="hidden" name="date" value={date} />

          <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>NIS</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Catatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {studentRows.map((student) => {
                  const existing = existingByStudent.get(student.id);
                  return (
                    <TableRow key={student.id}>
                      <TableCell className="font-medium">
                        {student.name}
                      </TableCell>
                      <TableCell>{student.nis}</TableCell>
                      <TableCell>
                        <Select
                          name={`status_${student.id}`}
                          defaultValue={existing?.status ?? "Hadir"}
                        >
                          <SelectTrigger className="w-[130px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ATTENDANCE_STATUSES.map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          name={`notes_${student.id}`}
                          defaultValue={existing?.notes ?? ""}
                          placeholder="Opsional"
                          maxLength={300}
                          className="w-full min-w-[200px]"
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button asChild variant="outline">
              <Link href="/attendance">Batal</Link>
            </Button>
            <Button type="submit">Simpan Kehadiran</Button>
          </div>
        </form>
      )}
    </div>
  );
}
