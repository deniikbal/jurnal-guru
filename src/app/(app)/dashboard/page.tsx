import Link from "next/link";
import { and, asc, count, desc, eq, gte, lte } from "drizzle-orm";
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  FileText,
  GraduationCap,
  NotebookPen,
  Plus,
} from "lucide-react";
import { requireSession } from "@/lib/auth";
import { countTeachers, journalWeeklyTrend } from "@/lib/queries";
import { TrendChart } from "@/components/trend-chart";
import { db } from "@/lib/db";
import {
  assessmentNames,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export default async function DashboardPage() {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const today = todayISO();
  const monthStart = monthStartISO(today);

  const ownerFilter = isAdmin
    ? undefined
    : eq(schedules.teacherId, session.userId);

  const [monthRows, totalRows, assessedRows, todayRows, recent, teachers] =
    await Promise.all([
      db
        .select({ value: count() })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .where(
          and(
            gte(journals.date, monthStart),
            lte(journals.date, today),
            ownerFilter,
          ),
        ),
      db
        .select({ value: count() })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .where(ownerFilter),
      db
        .select({ value: count() })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .where(and(eq(journals.hasAssessment, true), ownerFilter)),
      db
        .select({ value: count() })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .where(and(eq(journals.date, today), ownerFilter)),
      db
        .select({
          id: journals.id,
          date: journals.date,
          materi: journals.materi,
          hasAssessment: journals.hasAssessment,
          jamKe: schedules.jamKe,
          mapel: subjects.mapel,
          classroom: classes.classroom,
          teacherName: users.name,
          assessmentName: assessmentNames.name,
          assessmentType: gradeWeights.name,
          assessmentWeight: gradeWeights.weight,
        })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
        .innerJoin(classes, eq(schedules.classroomId, classes.id))
        .leftJoin(users, eq(journals.teacherId, users.id))
        .leftJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
        .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
        .where(ownerFilter)
        .orderBy(desc(journals.date), desc(journals.createdAt))
        .limit(6),
      isAdmin ? countTeachers(true) : Promise.resolve(0),
    ]);

  const monthCount = Number(monthRows[0]?.value ?? 0);
  const totalCount = Number(totalRows[0]?.value ?? 0);
  const assessedCount = Number(assessedRows[0]?.value ?? 0);
  const todayCount = Number(todayRows[0]?.value ?? 0);
  const withoutCount = Math.max(0, totalCount - assessedCount);

  const todayNameRaw = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const todayName = (DAYS as readonly string[]).includes(todayNameRaw)
    ? todayNameRaw
    : "Senin";

  const [scheduleRows, filledRows] = await Promise.all([
    db
      .select({
        id: schedules.id,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        teacherName: users.name,
      })
      .from(schedules)
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(users, eq(schedules.teacherId, users.id))
      .where(ownerFilter)
      .orderBy(asc(schedules.jamKe), asc(classes.classroom)),
    db
      .select({ scheduleId: journals.scheduleId })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .where(and(eq(journals.date, today), ownerFilter))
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
  const todaySessions = scheduleOptions.filter((s) => s.hari === todayName);
  const filledToday = new Set(filledRows.map((row) => row.scheduleId));
  const missingToday = todaySessions.filter((s) => !filledToday.has(s.id)).length;
  const trend = await journalWeeklyTrend(ownerFilter);

  const pctTotal = (value: number) =>
    totalCount > 0
      ? `${((value / totalCount) * 100).toFixed(1)}% dari total`
      : "Belum ada jurnal";

  const cards = isAdmin
    ? [
        {
          label: "Guru aktif",
          value: String(teachers),
          hint: "Akun guru yang aktif",
          icon: GraduationCap,
        },
        {
          label: "Jurnal bulan ini",
          value: String(monthCount),
          hint: `${formatDateID(monthStart)} – ${formatDateID(today)}`,
          icon: NotebookPen,
        },
        {
          label: "Total jurnal",
          value: String(totalCount),
          hint: "Seluruh jurnal tercatat",
          icon: BookOpen,
        },
        {
          label: "Dengan penilaian",
          value: String(assessedCount),
          hint: pctTotal(assessedCount),
          icon: ClipboardList,
        },
        {
          label: "Tanpa penilaian",
          value: String(withoutCount),
          hint: pctTotal(withoutCount),
          icon: FileText,
        },
      ]
    : [
        {
          label: "Jurnal hari ini",
          value: String(todayCount),
          hint: "Diisi hari ini",
          icon: CalendarDays,
        },
        {
          label: "Jurnal bulan ini",
          value: String(monthCount),
          hint: `${formatDateID(monthStart)} – ${formatDateID(today)}`,
          icon: NotebookPen,
        },
        {
          label: "Total jurnal",
          value: String(totalCount),
          hint: "Seluruh jurnal tercatat",
          icon: BookOpen,
        },
        {
          label: "Dengan penilaian",
          value: String(assessedCount),
          hint: pctTotal(assessedCount),
          icon: ClipboardList,
        },
        {
          label: "Tanpa penilaian",
          value: String(withoutCount),
          hint: pctTotal(withoutCount),
          icon: FileText,
        },
      ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-xs text-muted-foreground">
            Selamat datang, {session.name}.
          </p>
        </div>
        <Button asChild>
          <Link href="/journals">
            <BookOpen className="size-4" aria-hidden="true" />
            Buka Jurnal Harian
          </Link>
        </Button>
      </div>

      <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold">Jadwal Hari Ini</h2>
              {todaySessions.length > 0 &&
                (missingToday > 0 ? (
                  <Badge variant="destructive">
                    {missingToday} belum diisi
                  </Badge>
                ) : (
                  <Badge variant="secondary">Semua terisi</Badge>
                ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatDateID(today)} · isi jurnal langsung dari sini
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
          <div className="p-4">
            <Empty className="rounded-md border-0 py-8">
              <EmptyHeader>
                <EmptyTitle>Tidak ada jadwal hari ini</EmptyTitle>
                <EmptyDescription>
                  Pakai tombol &ldquo;Jadwal &amp; tanggal lain&rdquo; untuk
                  mengisi jurnal di tanggal berbeda.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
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
                        <NotebookPen className="size-4" aria-hidden="true" />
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

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card, index) => {
          const Icon = card.icon;
          return (
            <Card
              key={card.label}
              className={index === 4 ? "col-span-2 sm:col-span-1" : undefined}
            >
              <CardContent className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {card.label}
                  </p>
                  <p className="text-2xl leading-none font-semibold tabular-nums">
                    {card.value}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {card.hint}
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

      <Card>
        <CardContent className="space-y-3 pt-6">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Tren Jurnal</h2>
            <p className="text-xs text-muted-foreground">
              8 minggu terakhir · batang gelap = jurnal dengan penilaian
            </p>
          </div>
          <TrendChart
            data={trend}
            ariaLabel="Jumlah jurnal per minggu selama 8 minggu terakhir"
          />
        </CardContent>
      </Card>

      <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Jurnal Terbaru</h2>
            <p className="text-xs text-muted-foreground">
              {recent.length} jurnal terakhir · urut tanggal terbaru
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/journals">Lihat semua</Link>
          </Button>
        </div>

        {recent.length === 0 ? (
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada jurnal</EmptyTitle>
              <EmptyDescription>
                Buka menu Jurnal Harian, pilih jadwal dan tanggal, lalu isi
                materi kegiatannya.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="divide-y divide-foreground/15">
            {recent.map((row) => (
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
                      · Jam ke-{row.jamKe}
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
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
