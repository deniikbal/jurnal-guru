import Link from "next/link";
import { and, count, desc, eq, gte, lte } from "drizzle-orm";
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  FileText,
  GraduationCap,
  NotebookPen,
} from "lucide-react";
import { requireSession } from "@/lib/auth";
import { countTeachers } from "@/lib/queries";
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
  monthStartISO,
  todayISO,
} from "@/lib/format";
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
