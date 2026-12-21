import Link from "next/link";
import type { Metadata } from "next";
import { and, asc, avg, count, desc, eq, gte, lte } from "drizzle-orm";
import { NotebookPen, Pencil, Plus } from "lucide-react";
import { isUuid } from "@/lib/ids";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { classNaturalOrder } from "@/lib/class-order";
import {
  assessments,
  classes,
  gradeWeights,
  journals,
  schedules,
  subjects,
  users,
} from "@/lib/db/schema";
import {
  formatDateID,
  formatPercent,
  formatTime,
  monthStartISO,
  todayISO,
} from "@/lib/format";
import { DAYS } from "@/lib/validations";
import { JournalDialog } from "@/components/journal-dialog";
import { JournalFilters } from "@/components/journal-filters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata: Metadata = {
  title: "Jurnal Harian",
};

type SearchParams = {
  from?: string;
  to?: string;
  classroomId?: string;
};

export default async function JournalsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const sp = await searchParams;
  const today = todayISO();
  const defaultFrom = monthStartISO(today);
  const defaultTo = today;
  const from = sp.from || defaultFrom;
  const to = sp.to || defaultTo;
  const filterClass =
    isAdmin && isUuid(sp.classroomId) ? sp.classroomId : undefined;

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
      .select({ scheduleId: journals.scheduleId })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .where(
        and(
          eq(journals.date, today),
          isAdmin ? undefined : eq(schedules.teacherId, session.userId),
        ),
      )
      .groupBy(journals.scheduleId),
  ]);

  const dayIndex = (day: string) => (DAYS as readonly string[]).indexOf(day);
  const scheduleOptions = [...scheduleRows].sort(
    (a, b) =>
      dayIndex(a.hari) - dayIndex(b.hari) ||
      a.jamKe - b.jamKe ||
      a.classroom.localeCompare(b.classroom),
  );
  const pickerOptions = scheduleOptions.map((s) => ({
    id: s.id,
    label: `${s.hari} jam ke-${s.jamKe} · ${s.mapel} · ${s.classroom}`,
  }));
  const todaySessions = scheduleOptions.filter(
    (s) =>
      s.hari === todayName &&
      (!filterClass || s.classroomId === filterClass),
  );
  const filledToday = new Set(filledRows.map((row) => row.scheduleId));

  const conds = [];
  if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
  if (from) conds.push(gte(journals.date, from));
  if (to) conds.push(lte(journals.date, to));
  if (filterClass) conds.push(eq(schedules.classroomId, filterClass));

  const [rows, assessmentStats] = await Promise.all([
    db
      .select({
        id: journals.id,
        scheduleId: journals.scheduleId,
        date: journals.date,
        materi: journals.materi,
        hasAssessment: journals.hasAssessment,
        assessmentType: gradeWeights.name,
        assessmentWeight: gradeWeights.weight,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        teacherName: users.name,
      })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(journals.teacherId, users.id))
      .leftJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(journals.date), asc(schedules.jamKe)),
    db
      .select({
        journalId: assessments.journalId,
        jumlah: count(),
        rata: avg(assessments.score),
      })
      .from(assessments)
      .groupBy(assessments.journalId),
  ]);

  const statsByJournal = new Map(
    assessmentStats.map((s) => [
      s.journalId,
      { jumlah: Number(s.jumlah), rata: s.rata ? Number(s.rata) : null },
    ]),
  );

  const withAssessment = rows.filter((r) => r.hasAssessment).length;
  const summary = [
    { label: "Total jurnal", value: rows.length },
    { label: "Dengan penilaian", value: withAssessment },
    { label: "Tanpa penilaian", value: rows.length - withAssessment },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Jurnal Harian</h1>
        <p className="text-xs text-muted-foreground">
          {isAdmin
            ? "Pantau jurnal mengajar guru berdasarkan jadwal."
            : "Isi jurnal mengajar sesuai jadwal Anda."}
        </p>
      </div>

      <JournalFilters
        classes={classRows}
        selectedClassroomId={filterClass ?? null}
        from={from}
        to={to}
        defaultFrom={defaultFrom}
        defaultTo={defaultTo}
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
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Jadwal hari ini</h2>
              <p className="text-xs text-muted-foreground">
                {formatDateID(today)}
              </p>
            </div>
            <JournalDialog
              schedules={pickerOptions}
              defaultDate={today}
              trigger={
                <Button variant="outline" size="sm">
                  <Plus className="size-4" aria-hidden="true" />
                  Jadwal &amp; tanggal lain
                </Button>
              }
            />
          </div>

          {todaySessions.length === 0 ? (
            <div className="rounded-md border border-foreground/30 bg-card p-4 text-xs text-muted-foreground">
              {filterClass
                ? "Tidak ada jadwal hari ini untuk kelas yang dipilih."
                : "Tidak ada jadwal mengajar hari ini. Pakai tombol Jadwal & tanggal lain untuk mengisi jurnal di tanggal berbeda."}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {todaySessions.map((s) => {
                const filled = filledToday.has(s.id);
                return (
                  <div
                    key={s.id}
                    className="flex flex-col gap-3 rounded-md border border-foreground/30 bg-card p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm leading-snug font-semibold">
                          {s.mapel}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {s.classroom} · Jam ke-{s.jamKe} ·{" "}
                          {formatTime(s.jamMulai)}–
                          {formatTime(s.jamSelesai)}
                        </p>
                        {isAdmin && s.teacherName && (
                          <p className="text-xs text-muted-foreground">
                            {s.teacherName}
                          </p>
                        )}
                      </div>
                      <Badge variant={filled ? "secondary" : "outline"}>
                        {filled ? "Sudah diisi" : "Belum diisi"}
                      </Badge>
                    </div>
                    <JournalDialog
                      scheduleId={s.id}
                      date={today}
                      trigger={
                        <Button
                          variant={filled ? "outline" : "default"}
                          size="sm"
                          className="self-start sm:self-end"
                        >
                          <NotebookPen
                            className="size-4"
                            aria-hidden="true"
                          />
                          {filled ? "Edit Jurnal" : "Isi Jurnal"}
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

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {summary.map((stat, index) => (
          <Card
            key={stat.label}
            className={index === 2 ? "col-span-2 sm:col-span-1" : undefined}
          >
            <CardHeader className="pb-2">
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {stat.value}
              </CardTitle>
            </CardHeader>
            <CardContent />
          </Card>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Rekap jurnal</h2>
          <p className="text-xs text-muted-foreground">
            Periode: {formatDateID(from)} – {formatDateID(to)}
          </p>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-md border border-foreground/30 bg-card">
            <Empty className="rounded-md border-0 py-8">
              <EmptyHeader>
                <EmptyTitle>Belum ada jurnal</EmptyTitle>
                <EmptyDescription>
                  Isi jurnal dari kartu jadwal hari ini, atau pakai tombol
                  Jadwal &amp; tanggal lain di atas.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <ul className="space-y-2">
            {rows.map((row) => {
              const stat = statsByJournal.get(row.id);
              return (
                <li
                  key={row.id}
                  className="rounded-md border border-foreground/30 bg-card p-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {formatDateID(row.date)}
                        </span>{" "}
                        · {row.hari}
                      </p>
                      <p className="text-sm font-semibold">
                        {row.mapel}{" "}
                        <span className="font-normal text-muted-foreground">
                          · {row.classroom}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Jam ke-{row.jamKe} · {formatTime(row.jamMulai)}–
                        {formatTime(row.jamSelesai)}
                        {isAdmin && row.teacherName
                          ? ` · ${row.teacherName}`
                          : ""}
                      </p>
                      <p className="line-clamp-2 pt-1 text-sm text-foreground/90">
                        {row.materi}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {row.hasAssessment ? (
                          <Badge variant="secondary">Ada penilaian</Badge>
                        ) : (
                          <Badge variant="outline">Tanpa penilaian</Badge>
                        )}
                      </div>
                      {row.hasAssessment && (
                        <p className="text-xs text-muted-foreground sm:text-right">
                          {row.assessmentType ?? "Penilaian"}
                          {row.assessmentWeight != null
                            ? ` (${formatPercent(row.assessmentWeight)})`
                            : ""}
                          {stat
                            ? ` • ${stat.jumlah} siswa${
                                stat.rata !== null
                                  ? ` • rata-rata ${stat.rata.toFixed(1)}`
                                  : ""
                              }`
                            : ""}
                        </p>
                      )}
                      <JournalDialog
                        scheduleId={row.scheduleId}
                        date={row.date}
                        trigger={
                          <Button variant="outline" size="sm">
                            <Pencil className="size-4" aria-hidden="true" />
                            Edit
                          </Button>
                        }
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
