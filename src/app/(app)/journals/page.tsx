import Link from "next/link";
import type { Metadata } from "next";
import {
  and,
  asc,
  avg,
  count,
  desc,
  eq,
  gte,
  inArray,
  lte,
  sql,
} from "drizzle-orm";
import {
  Calculator,
  CalendarDays,
  ClipboardList,
  FileText,
  NotebookPen,
  Pencil,
  Plus,
  Users,
} from "lucide-react";
import { isUuid } from "@/lib/ids";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { classNaturalOrder } from "@/lib/class-order";
import {
  assessmentNames,
  assessments,
  classes,
  gradeWeights,
  journalPhotos,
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
import { JournalPhotosDialog } from "@/components/journal-photos-dialog";
import { JournalFilters } from "@/components/journal-filters";
import { ListPagination } from "@/components/list-pagination";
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
  title: "Jurnal Harian",
};

type SearchParams = {
  from?: string;
  to?: string;
  classroomId?: string;
  page?: string;
};

const PAGE_SIZE = 10;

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
  const whereClause = conds.length ? and(...conds) : undefined;

  const [[summaryRow], [scoreRow]] = await Promise.all([
    db
      .select({
        total: count(journals.id),
        withAssessment: sql<number>`count(*) filter (where ${journals.hasAssessment})`.mapWith(
          Number,
        ),
      })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .where(whereClause),
    db
      .select({
        totalNilai: count(assessments.id),
        rata: avg(assessments.score),
      })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .innerJoin(assessments, eq(assessments.journalId, journals.id))
      .where(and(...conds, eq(journals.hasAssessment, true))),
  ]);

  const totalItems = Number(summaryRow?.total ?? 0);
  const withAssessment = Number(summaryRow?.withAssessment ?? 0);
  const withoutAssessment = totalItems - withAssessment;
  const totalNilai = Number(scoreRow?.totalNilai ?? 0);
  const rataRata =
    scoreRow?.rata != null && Number.isFinite(Number(scoreRow.rata))
      ? Number(scoreRow.rata)
      : null;

  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const parsedPage = Number.parseInt(String(sp.page ?? ""), 10);
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.min(parsedPage, totalPages)
      : 1;

  const rows = await db
    .select({
      id: journals.id,
      scheduleId: journals.scheduleId,
      date: journals.date,
      materi: journals.materi,
      hasAssessment: journals.hasAssessment,
      assessmentName: assessmentNames.name,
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
    .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
    .where(whereClause)
    .orderBy(desc(journals.date), asc(schedules.jamKe))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  const pageJournalIds = rows.map((row) => row.id);
  const [assessmentStats, photoStats] = await Promise.all([
    pageJournalIds.length > 0
      ? db
          .select({
            journalId: assessments.journalId,
            jumlah: count(),
            rata: avg(assessments.score),
          })
          .from(assessments)
          .where(inArray(assessments.journalId, pageJournalIds))
          .groupBy(assessments.journalId)
      : Promise.resolve([]),
    pageJournalIds.length > 0
      ? db
          .select({
            journalId: journalPhotos.journalId,
            jumlah: count(),
          })
          .from(journalPhotos)
          .where(inArray(journalPhotos.journalId, pageJournalIds))
          .groupBy(journalPhotos.journalId)
      : Promise.resolve([]),
  ]);
  const photoCountByJournal = new Map(
    photoStats.map((row) => [row.journalId, Number(row.jumlah)]),
  );

  const statsByJournal = new Map(
    assessmentStats.map((s) => [
      s.journalId,
      { jumlah: Number(s.jumlah), rata: s.rata ? Number(s.rata) : null },
    ]),
  );

  const pctTotal = (value: number) =>
    totalItems > 0
      ? `${((value / totalItems) * 100).toFixed(1)}% dari total`
      : "Belum ada jurnal";
  const stats = [
    {
      label: "Total jurnal",
      value: String(totalItems),
      hint: "Sesuai filter periode",
      icon: NotebookPen,
    },
    {
      label: "Dengan penilaian",
      value: String(withAssessment),
      hint: pctTotal(withAssessment),
      icon: ClipboardList,
    },
    {
      label: "Tanpa penilaian",
      value: String(withoutAssessment),
      hint: pctTotal(withoutAssessment),
      icon: FileText,
    },
    {
      label: "Nilai tercatat",
      value: String(totalNilai),
      hint: `${withAssessment} jurnal berpenilaian`,
      icon: Users,
    },
    {
      label: "Rata-rata nilai",
      value: rataRata !== null ? rataRata.toFixed(1) : "-",
      hint: totalNilai > 0 ? `Dari ${totalNilai} nilai` : "Belum ada nilai",
      icon: Calculator,
    },
  ];

  const pageQuery = new URLSearchParams();
  if (sp.from) pageQuery.set("from", sp.from);
  if (sp.to) pageQuery.set("to", sp.to);
  if (filterClass) pageQuery.set("classroomId", filterClass);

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
              <h2 className="text-sm font-semibold">Jadwal Hari Ini</h2>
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
                    className="flex flex-col gap-3 rounded-md border border-foreground/30 bg-card p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
                        <NotebookPen className="size-4" aria-hidden="true" />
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

      <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Rekap Jurnal</h2>
            <p className="text-xs text-muted-foreground">
              Total {totalItems} jurnal · Periode: {formatDateID(from)} –{" "}
              {formatDateID(to)}
            </p>
          </div>
        </div>

        {totalItems === 0 ? (
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada jurnal</EmptyTitle>
              <EmptyDescription>
                Isi jurnal dari kartu jadwal hari ini, atau pakai tombol
                Jadwal &amp; tanggal lain di atas.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <ul className="divide-y divide-foreground/15">
              {rows.map((row) => {
                const stat = statsByJournal.get(row.id);
                return (
                  <li
                    key={row.id}
                    className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
                        <CalendarDays className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm leading-snug font-semibold">
                            {row.mapel}
                          </p>
                          <Badge
                            variant="outline"
                            className="border-transparent bg-table-header text-table-header-foreground"
                          >
                            {row.classroom}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {formatDateID(row.date)}
                          </span>{" "}
                          · {row.hari} · Jam ke-{row.jamKe} ·{" "}
                          {formatTime(row.jamMulai)}–
                          {formatTime(row.jamSelesai)}
                          {isAdmin && row.teacherName
                            ? ` · ${row.teacherName}`
                            : ""}
                        </p>
                        <p className="line-clamp-2 pt-1 text-sm text-foreground/90">
                          {row.materi}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
                      {row.hasAssessment ? (
                        <Badge variant="secondary">Ada penilaian</Badge>
                      ) : (
                        <Badge variant="outline">Tanpa penilaian</Badge>
                      )}
                      {row.hasAssessment && (
                        <p className="text-xs text-muted-foreground sm:text-right">
                          {row.assessmentName ?? row.assessmentType ?? "Penilaian"}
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
                      <div className="flex flex-wrap items-start justify-end gap-1.5">
                        <JournalPhotosDialog
                          journalId={row.id}
                          label={
                            (photoCountByJournal.get(row.id) ?? 0) > 0
                              ? `Foto (${photoCountByJournal.get(row.id)})`
                              : "Foto"
                          }
                        />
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
            {totalItems > 0 && (
              <ListPagination
                basePath="/journals"
                itemLabel="jurnal"
                page={page}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                totalItems={totalItems}
                query={pageQuery.toString()}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}
