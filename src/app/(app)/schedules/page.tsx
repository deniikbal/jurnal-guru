import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, schedules, subjects, users } from "@/lib/db/schema";
import { isUuid } from "@/lib/ids";
import { DAYS } from "@/lib/validations";
import {
  SchedulesManager,
  type ScheduleItem,
} from "@/components/schedules-manager";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type SearchParams = {
  hari?: string;
  classroomId?: string;
};

export default async function SchedulesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const sp = await searchParams;

  const filterHari = (DAYS as readonly string[]).includes(sp.hari ?? "")
    ? (sp.hari as (typeof DAYS)[number])
    : undefined;
  const filterClass = isUuid(sp.classroomId) ? sp.classroomId : undefined;

  const [subjectOptions, classOptions, teacherOptions] = await Promise.all([
    db
      .select({ id: subjects.id, label: subjects.mapel })
      .from(subjects)
      .orderBy(asc(subjects.mapel)),
    db
      .select({ id: classes.id, label: classes.classroom })
      .from(classes)
      .orderBy(asc(classes.classroom)),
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
  if (isAdmin && filterHari) conds.push(eq(schedules.hari, filterHari));
  if (isAdmin && filterClass) conds.push(eq(schedules.classroomId, filterClass));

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
        <form
          action="/schedules"
          method="get"
          className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3"
        >
          <div className="space-y-1">
            <Label htmlFor="filter-hari" className="text-xs">
              Hari
            </Label>
            <Select name="hari" defaultValue={filterHari ?? "all"}>
              <SelectTrigger id="filter-hari" className="w-[140px]">
                <SelectValue placeholder="Semua hari" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua hari</SelectItem>
                {DAYS.map((day) => (
                  <SelectItem key={day} value={day}>
                    {day}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="filter-kelas" className="text-xs">
              Kelas
            </Label>
            <Select
              name="classroomId"
              defaultValue={filterClass ?? "all"}
            >
              <SelectTrigger id="filter-kelas" className="w-[140px]">
                <SelectValue placeholder="Semua kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kelas</SelectItem>
                {classOptions.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" variant="secondary">
            Filter
          </Button>
          <Button asChild variant="ghost">
            <Link href="/schedules">Reset</Link>
          </Button>
        </form>
      )}

      <SchedulesManager
        rows={rows}
        subjects={subjectOptions}
        classes={classOptions}
        teachers={teacherOptions}
        canManage={isAdmin}
      />
    </div>
  );
}
