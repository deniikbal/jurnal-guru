import Link from "next/link";
import type { Metadata } from "next";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  lte,
  max,
  min,
  sql,
} from "drizzle-orm";
import {
  BookOpen,
  CalendarDays,
  CircleCheck,
  ClipboardCheck,
  FileText,
  Thermometer,
  UserX,
} from "lucide-react";
import { isUuid } from "@/lib/ids";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { classNaturalOrder } from "@/lib/class-order";
import {
  attendances,
  classes,
  schedules,
  subjects,
  users,
} from "@/lib/db/schema";
import {
  formatDateID,
  formatTime,
  todayISO,
} from "@/lib/format";
import { DAYS } from "@/lib/validations";
import { AttendanceDialog } from "@/components/attendance-dialog";
import { AttendanceFilters } from "@/components/attendance-filters";
import {
  AttendanceMonthlyReport,
  type AttendanceMonthRow,
  type AttendanceYearMonth,
} from "@/components/attendance-monthly-report";
import { ListPagination } from "@/components/list-pagination";
import { ATTENDANCE_BADGE_STYLES } from "@/lib/attendance-styles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata: Metadata = {
  title: "Kehadiran",
};

type SearchParams = {
  month?: string;
  classroomId?: string;
  page?: string;
};

const PAGE_SIZE = 10;

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function monthRange(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, "0")}`,
    label: `${MONTH_NAMES[monthNumber - 1]} ${year}`,
  };
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const sp = await searchParams;
  const today = todayISO();
  const filterClass =
    isAdmin && isUuid(sp.classroomId) ? sp.classroomId : undefined;

  const [spanRow] = await db
    .select({ minDate: min(attendances.date), maxDate: max(attendances.date) })
    .from(attendances)
    .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
    .where(
      isAdmin ? undefined : eq(schedules.teacherId, session.userId),
    );

  const defaultMonth = (spanRow?.maxDate ?? today).slice(0, 7);
  const monthParam = sp.month && MONTH_RE.test(sp.month) ? sp.month : undefined;
  const month = monthParam ?? defaultMonth;
  const range = monthRange(month);
  const from = range.start;
  const to = range.end;
  const yearValue = month.slice(0, 4);

  const yearSet = new Set<string>([
    yearValue,
    today.slice(0, 4),
    ...(spanRow?.minDate ? [spanRow.minDate.slice(0, 4)] : []),
    ...(spanRow?.maxDate ? [spanRow.maxDate.slice(0, 4)] : []),
  ]);
  const years = [...yearSet].sort().reverse();
  const canReset =
    Boolean(filterClass) ||
    Boolean(monthParam) ||
    month !== defaultMonth;

  const todayNameRaw = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const todayName = (DAYS as readonly string[]).includes(todayNameRaw)
    ? todayNameRaw
    : "Senin";

  const [scheduleRows, classRows, filledRows] = await Promise.all([
    db
      .select({
        id: schedules.id,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        classroomId: schedules.classroomId,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        teacherName: users.name,
      })
      .from(schedules)
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(schedules.teacherId, users.id))
      .where(isAdmin ? undefined : eq(schedules.teacherId, session.userId)),
    isAdmin
      ? db
          .select({ id: classes.id, label: classes.classroom })
          .from(classes)
          .orderBy(...classNaturalOrder())
      : Promise.resolve([]),
    db
      .select({
        scheduleId: attendances.scheduleId,
        total: count(),
      })
      .from(attendances)
      .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
      .where(
        and(
          eq(attendances.date, today),
          isAdmin ? undefined : eq(schedules.teacherId, session.userId),
        ),
      )
      .groupBy(attendances.scheduleId),
  ]);

  const dayIndex = (day: string) => (DAYS as readonly string[]).indexOf(day);
  const scheduleOptions = [...scheduleRows].sort(
    (a, b) =>
      dayIndex(a.hari) - dayIndex(b.hari) ||
      a.jamKe - b.jamKe ||
      a.classroom.localeCompare(b.classroom),
  );
  const todaySessions = scheduleOptions.filter(
    (s) =>
      s.hari === todayName &&
      (!filterClass || s.classroomId === filterClass),
  );
  const filledBySchedule = new Map(
    filledRows.map((row) => [row.scheduleId, Number(row.total)]),
  );

  const conds = [];
  if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
  if (from) conds.push(gte(attendances.date, from));
  if (to) conds.push(lte(attendances.date, to));
  if (filterClass) conds.push(eq(schedules.classroomId, filterClass));
  const whereClause = conds.length ? and(...conds) : undefined;

  const [summaryRow] = await db
    .select({
      total: count(),
      sessions: sql<number>`count(distinct (${attendances.scheduleId}, ${attendances.date}))`.mapWith(
        Number,
      ),
      hadir: sql<number>`count(*) filter (where ${attendances.status} = 'Hadir')`.mapWith(
        Number,
      ),
      sakit: sql<number>`count(*) filter (where ${attendances.status} = 'Sakit')`.mapWith(
        Number,
      ),
      izin: sql<number>`count(*) filter (where ${attendances.status} = 'Izin')`.mapWith(
        Number,
      ),
      alpa: sql<number>`count(*) filter (where ${attendances.status} = 'Alpa')`.mapWith(
        Number,
      ),
    })
    .from(attendances)
    .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
    .where(whereClause);

  const totalPresensi = Number(summaryRow?.total ?? 0);
  const totalSessions = Number(summaryRow?.sessions ?? 0);
  const hadirCount = Number(summaryRow?.hadir ?? 0);
  const sakitCount = Number(summaryRow?.sakit ?? 0);
  const izinCount = Number(summaryRow?.izin ?? 0);
  const alpaCount = Number(summaryRow?.alpa ?? 0);

  const totalPages = Math.max(1, Math.ceil(totalSessions / PAGE_SIZE));
  const parsedPage = Number.parseInt(String(sp.page ?? ""), 10);
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.min(parsedPage, totalPages)
      : 1;

  const sessionRowsRaw = await db
    .select({
      scheduleId: attendances.scheduleId,
      date: attendances.date,
      hari: schedules.hari,
      jamKe: schedules.jamKe,
      jamMulai: schedules.jamMulai,
      jamSelesai: schedules.jamSelesai,
      mapel: subjects.mapel,
      classroom: classes.classroom,
      teacherName: users.name,
      total: count(),
      hadir: sql<string>`count(*) filter (where ${attendances.status} = 'Hadir')`,
      sakit: sql<string>`count(*) filter (where ${attendances.status} = 'Sakit')`,
      izin: sql<string>`count(*) filter (where ${attendances.status} = 'Izin')`,
      alpa: sql<string>`count(*) filter (where ${attendances.status} = 'Alpa')`,
    })
    .from(attendances)
    .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
    .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .leftJoin(users, eq(schedules.teacherId, users.id))
    .where(whereClause)
    .groupBy(
      attendances.scheduleId,
      attendances.date,
      schedules.hari,
      schedules.jamKe,
      schedules.jamMulai,
      schedules.jamSelesai,
      subjects.mapel,
      classes.classroom,
      users.name,
    )
    .orderBy(desc(attendances.date), asc(schedules.jamKe), ...classNaturalOrder())
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  const sessions = sessionRowsRaw.map((row) => ({
    scheduleId: row.scheduleId,
    date: row.date,
    hari: row.hari,
    jamKe: row.jamKe,
    jamMulai: row.jamMulai.slice(0, 5),
    jamSelesai: row.jamSelesai.slice(0, 5),
    mapel: row.mapel,
    classroom: row.classroom,
    teacherName: row.teacherName,
    total: Number(row.total),
    hadir: Number(row.hadir),
    sakit: Number(row.sakit),
    izin: Number(row.izin),
    alpa: Number(row.alpa),
  }));

  const yearStart = `${yearValue}-01-01`;
  const yearEnd = `${yearValue}-12-31`;
  const yearConds = [gte(attendances.date, yearStart), lte(attendances.date, yearEnd)];
  if (!isAdmin) yearConds.push(eq(schedules.teacherId, session.userId));
  if (filterClass) yearConds.push(eq(schedules.classroomId, filterClass));

  const [classRecapRows, mapelRecapRows, yearRows] = await Promise.all([
    db
      .select({
        label: classes.classroom,
        sesi: sql<number>`count(distinct (${attendances.scheduleId}, ${attendances.date}))`.mapWith(
          Number,
        ),
        hadir: sql<number>`count(*) filter (where ${attendances.status} = 'Hadir')`.mapWith(
          Number,
        ),
        sakit: sql<number>`count(*) filter (where ${attendances.status} = 'Sakit')`.mapWith(
          Number,
        ),
        izin: sql<number>`count(*) filter (where ${attendances.status} = 'Izin')`.mapWith(
          Number,
        ),
        alpa: sql<number>`count(*) filter (where ${attendances.status} = 'Alpa')`.mapWith(
          Number,
        ),
        total: count(),
      })
      .from(attendances)
      .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
      .leftJoin(classes, eq(schedules.classroomId, classes.id))
      .where(whereClause)
      .groupBy(classes.classroom)
      .orderBy(...classNaturalOrder()),
    db
      .select({
        label: subjects.mapel,
        sesi: sql<number>`count(distinct (${attendances.scheduleId}, ${attendances.date}))`.mapWith(
          Number,
        ),
        hadir: sql<number>`count(*) filter (where ${attendances.status} = 'Hadir')`.mapWith(
          Number,
        ),
        sakit: sql<number>`count(*) filter (where ${attendances.status} = 'Sakit')`.mapWith(
          Number,
        ),
        izin: sql<number>`count(*) filter (where ${attendances.status} = 'Izin')`.mapWith(
          Number,
        ),
        alpa: sql<number>`count(*) filter (where ${attendances.status} = 'Alpa')`.mapWith(
          Number,
        ),
        total: count(),
      })
      .from(attendances)
      .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .where(whereClause)
      .groupBy(subjects.mapel)
      .orderBy(asc(subjects.mapel)),
    db
      .select({
        month: sql<string>`to_char(${attendances.date}, 'YYYY-MM')`,
        sesi: sql<number>`count(distinct (${attendances.scheduleId}, ${attendances.date}))`.mapWith(
          Number,
        ),
        hadir: sql<number>`count(*) filter (where ${attendances.status} = 'Hadir')`.mapWith(
          Number,
        ),
        total: count(),
      })
      .from(attendances)
      .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
      .where(and(...yearConds))
      .groupBy(sql`to_char(${attendances.date}, 'YYYY-MM')`),
  ]);

  const perClass: AttendanceMonthRow[] = classRecapRows.map((row) => ({
    label: row.label ?? "Tanpa kelas",
    sesi: row.sesi,
    hadir: row.hadir,
    sakit: row.sakit,
    izin: row.izin,
    alpa: row.alpa,
    total: Number(row.total),
  }));
  const perMapel: AttendanceMonthRow[] = mapelRecapRows.map((row) => ({
    label: row.label,
    sesi: row.sesi,
    hadir: row.hadir,
    sakit: row.sakit,
    izin: row.izin,
    alpa: row.alpa,
    total: Number(row.total),
  }));
  const monthTotals: AttendanceMonthRow = {
    label: "Total",
    sesi: totalSessions,
    hadir: hadirCount,
    sakit: sakitCount,
    izin: izinCount,
    alpa: alpaCount,
    total: totalPresensi,
  };
  const yearMonthMap = new Map(yearRows.map((row) => [row.month, row]));
  const yearMonths: AttendanceYearMonth[] = MONTH_SHORT.map((label, index) => {
    const key = `${yearValue}-${String(index + 1).padStart(2, "0")}`;
    const row = yearMonthMap.get(key);
    return {
      month: key,
      label,
      sesi: row?.sesi ?? 0,
      hadir: row?.hadir ?? 0,
      total: row ? Number(row.total) : 0,
    };
  });

  const pctHint = (value: number) =>
    totalPresensi > 0
      ? `${((value / totalPresensi) * 100).toFixed(1)}% dari total`
      : "Belum ada presensi";
  const stats = [
    {
      label: "Total presensi",
      value: String(totalPresensi),
      hint: `${totalSessions} sesi tercatat`,
      icon: ClipboardCheck,
    },
    {
      label: "Hadir",
      value: String(hadirCount),
      hint: pctHint(hadirCount),
      icon: CircleCheck,
    },
    {
      label: "Sakit",
      value: String(sakitCount),
      hint: pctHint(sakitCount),
      icon: Thermometer,
    },
    {
      label: "Izin",
      value: String(izinCount),
      hint: pctHint(izinCount),
      icon: FileText,
    },
    {
      label: "Alpa",
      value: String(alpaCount),
      hint: pctHint(alpaCount),
      icon: UserX,
    },
  ];

  const pageQuery = new URLSearchParams();
  pageQuery.set("month", month);
  if (filterClass) pageQuery.set("classroomId", filterClass);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Kehadiran</h1>
        <p className="text-xs text-muted-foreground">
          {isAdmin
            ? "Catat dan pantau kehadiran siswa per sesi jadwal."
            : "Catat dan lihat kehadiran siswa pada jadwal Anda."}
        </p>
      </div>

      <AttendanceFilters
        classes={classRows}
        selectedClassroomId={filterClass ?? null}
        month={month}
        years={years}
        canReset={canReset}
      />

      {scheduleOptions.length === 0 ? (
        <div className="rounded-md border border-foreground/30 bg-card p-6 text-xs text-muted-foreground">
          Belum ada jadwal.{" "}
          {isAdmin ? (
            <>
              Tambahkan jadwal dulu di menu{" "}
              <Link
                href="/schedules"
                className="font-medium text-foreground underline"
              >
                Jadwal
              </Link>
              .
            </>
          ) : (
            "Anda belum diberi jadwal mengajar."
          )}
        </div>
      ) : (
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold">Jadwal Hari Ini</h2>
            <p className="text-xs text-muted-foreground">
              {formatDateID(today)}
            </p>
          </div>

          {todaySessions.length === 0 ? (
            <div className="rounded-md border border-foreground/30 bg-card p-4 text-xs text-muted-foreground">
              {filterClass
                ? "Tidak ada jadwal hari ini untuk kelas yang dipilih."
                : "Tidak ada jadwal mengajar hari ini. Kehadiran bisa diisi lewat rekap sesi di bawah."}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {todaySessions.map((s) => {
                const filled = filledBySchedule.get(s.id) ?? 0;
                return (
                  <div
                    key={s.id}
                    className="flex flex-col gap-3 rounded-md border border-foreground/30 bg-card p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
                        <BookOpen className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-semibold">
                            {s.mapel}
                          </p>
                          <Badge
                            variant="outline"
                            className="border-transparent bg-table-header text-table-header-foreground"
                          >
                            {s.classroom}
                          </Badge>
                        </div>
                        <p className="pt-0.5 text-xs text-muted-foreground">
                          Jam ke-{s.jamKe} · {formatTime(s.jamMulai)}–
                          {formatTime(s.jamSelesai)}
                        </p>
                        {isAdmin && s.teacherName && (
                          <p className="text-[11px] text-muted-foreground">
                            {s.teacherName}
                          </p>
                        )}
                      </div>
                      <Badge variant={filled > 0 ? "secondary" : "outline"}>
                        {filled > 0 ? "Sudah diisi" : "Belum diisi"}
                      </Badge>
                    </div>
                    <AttendanceDialog
                      scheduleId={s.id}
                      date={today}
                      trigger={
                        <Button
                          variant={filled > 0 ? "outline" : "default"}
                          size="sm"
                          className="self-start sm:self-end"
                        >
                          <ClipboardCheck
                            className="size-4"
                            aria-hidden="true"
                          />
                          {filled > 0
                            ? `Edit Kehadiran (${filled} siswa)`
                            : "Isi Kehadiran"}
                        </Button>
                      }
                    />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card
              key={stat.label}
              className={index === 4 ? "col-span-2 sm:col-span-1" : undefined}
            >
              <CardContent className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {stat.label}
                  </p>
                  <p className="text-2xl leading-none font-semibold tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {stat.hint}
                  </p>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <AttendanceMonthlyReport
        monthLabel={range.label}
        month={month}
        perClass={perClass}
        perMapel={perMapel}
        totals={monthTotals}
        yearMonths={yearMonths}
        classQuery={filterClass ?? null}
      />

      <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Rekap per Sesi</h2>
            <p className="text-xs text-muted-foreground">
              Total {totalSessions} sesi · Periode: {formatDateID(from)} –{" "}
              {formatDateID(to)}
            </p>
          </div>
        </div>

        {sessions.length === 0 ? (
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada data kehadiran</EmptyTitle>
              <EmptyDescription>
                Isi kehadiran dari kartu jadwal hari ini di atas, atau ubah
                periode filter untuk melihat sesi lain.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <ul className="divide-y divide-foreground/15">
              {sessions.map((s) => (
                <li
                  key={`${s.scheduleId}|${s.date}`}
                  className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
                      <CalendarDays className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm leading-snug font-semibold">
                          {s.mapel}
                        </p>
                        <Badge
                          variant="outline"
                          className="border-transparent bg-table-header text-table-header-foreground"
                        >
                          {s.classroom}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {formatDateID(s.date)}
                        </span>{" "}
                        · {s.hari} · Jam ke-{s.jamKe} · {formatTime(s.jamMulai)}
                        –{formatTime(s.jamSelesai)}
                        {isAdmin && s.teacherName ? ` · ${s.teacherName}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    <Badge
                      variant="outline"
                      className={ATTENDANCE_BADGE_STYLES.Hadir}
                    >
                      Hadir {s.hadir}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={ATTENDANCE_BADGE_STYLES.Sakit}
                    >
                      Sakit {s.sakit}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={ATTENDANCE_BADGE_STYLES.Izin}
                    >
                      Izin {s.izin}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={ATTENDANCE_BADGE_STYLES.Alpa}
                    >
                      Alpa {s.alpa}
                    </Badge>
                    <AttendanceDialog
                      scheduleId={s.scheduleId}
                      date={s.date}
                      trigger={
                        <Button variant="outline" size="sm">
                          Detail
                        </Button>
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
            {totalSessions > 0 && (
              <ListPagination
                basePath="/attendance"
                itemLabel="sesi"
                page={page}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                totalItems={totalSessions}
                query={pageQuery.toString()}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}
