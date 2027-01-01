import type { Metadata } from "next";
import { and, asc, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { classNaturalOrder } from "@/lib/class-order";
import { classes, schedules, subjects, users } from "@/lib/db/schema";
import { isUuid } from "@/lib/ids";
import { DAYS } from "@/lib/validations";
import { ScheduleFilters } from "@/components/schedule-filters";
import {
  SchedulesManager,
  type ScheduleDay,
  type ScheduleItem,
} from "@/components/schedules-manager";

export const metadata: Metadata = {
  title: "Jadwal Pembelajaran",
};

type SearchParams = {
  classroomId?: string;
  teacherId?: string;
};

export default async function SchedulesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const sp = await searchParams;

  const filterClass = isUuid(sp.classroomId) ? sp.classroomId : undefined;
  const filterTeacher = isUuid(sp.teacherId) ? sp.teacherId : undefined;

  const [subjectOptions, classOptions, teacherOptions] = await Promise.all([
    db
      .select({ id: subjects.id, label: subjects.mapel })
      .from(subjects)
      .orderBy(asc(subjects.mapel)),
    db
      .select({ id: classes.id, label: classes.classroom })
      .from(classes)
      .orderBy(...classNaturalOrder()),
    isAdmin
      ? db
          .select({ id: users.id, label: users.name })
          .from(users)
          .where(eq(users.role, "guru"))
          .orderBy(asc(users.name))
      : Promise.resolve([]),
  ]);

  const conds = [];
  if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
  if (isAdmin && filterClass) {
    conds.push(eq(schedules.classroomId, filterClass));
  }
  if (isAdmin && filterTeacher) {
    conds.push(eq(schedules.teacherId, filterTeacher));
  }

  const raw = await db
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
    .where(conds.length ? and(...conds) : undefined);

  const dayIndex = (day: string) => (DAYS as readonly string[]).indexOf(day);

  const rows: ScheduleItem[] = raw
    .map((row) => ({
      ...row,
      jamMulai: row.jamMulai.slice(0, 5),
      jamSelesai: row.jamSelesai.slice(0, 5),
    }))
    .sort(
      (a, b) =>
        dayIndex(a.hari) - dayIndex(b.hari) ||
        a.jamKe - b.jamKe ||
        a.classroom.localeCompare(b.classroom),
    );

  const todayNameRaw = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const todayName = (DAYS as readonly string[]).includes(todayNameRaw)
    ? (todayNameRaw as ScheduleDay)
    : "Senin";
  const defaultDay: ScheduleDay = rows.some((r) => r.hari === todayName)
    ? todayName
    : (rows[0]?.hari ?? todayName);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Jadwal Pembelajaran</h1>
        <p className="text-xs text-muted-foreground">
          {isAdmin
            ? "Atur jadwal pelajaran per kelas dan guru."
            : "Jadwal mengajar Anda."}
        </p>
      </div>

      {isAdmin && (
        <ScheduleFilters
          classes={classOptions}
          teachers={teacherOptions}
          selectedClassroomId={filterClass ?? null}
          selectedTeacherId={filterTeacher ?? null}
        />
      )}

      <SchedulesManager
        rows={rows}
        subjects={subjectOptions}
        classes={classOptions}
        teachers={teacherOptions}
        canManage
        selfTeacherName={isAdmin ? null : session.name}
        defaultDay={defaultDay}
      />
    </div>
  );
}
