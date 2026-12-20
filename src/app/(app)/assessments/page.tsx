import type { Metadata } from "next";
import {
  and,
  asc,
  avg,
  count,
  desc,
  eq,
  gte,
  lte,
  max,
  min,
} from "drizzle-orm";
import { Eye, Pencil } from "lucide-react";
import { isUuid } from "@/lib/ids";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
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
import { AssessmentDetailDialog } from "@/components/assessment-detail-dialog";
import { AssessmentFilters } from "@/components/assessment-filters";
import { JournalDialog } from "@/components/journal-dialog";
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
  title: "Penilaian",
};

type SearchParams = {
  from?: string;
  to?: string;
  classroomId?: string;
  mapelId?: string;
};

export default async function AssessmentsPage({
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
  const filterClass = isUuid(sp.classroomId) ? sp.classroomId : undefined;
  const filterMapel = isUuid(sp.mapelId) ? sp.mapelId : undefined;

  const teacherScope = isAdmin
    ? undefined
    : eq(schedules.teacherId, session.userId);

  const [classRows, mapelRows] = await Promise.all([
    db
      .selectDistinct({ id: classes.id, label: classes.classroom })
      .from(schedules)
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .where(teacherScope)
      .orderBy(asc(classes.classroom)),
    db
      .selectDistinct({ id: subjects.id, label: subjects.mapel })
      .from(schedules)
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .where(teacherScope)
      .orderBy(asc(subjects.mapel)),
  ]);

  const conds = [eq(journals.hasAssessment, true)];
  if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
  if (from) conds.push(gte(journals.date, from));
  if (to) conds.push(lte(journals.date, to));
  if (filterClass) conds.push(eq(schedules.classroomId, filterClass));
  if (filterMapel) conds.push(eq(schedules.mapelId, filterMapel));

  const rawRows = await db
    .select({
      id: journals.id,
      scheduleId: journals.scheduleId,
      date: journals.date,
      materi: journals.materi,
      hari: schedules.hari,
      jamKe: schedules.jamKe,
      jamMulai: schedules.jamMulai,
      jamSelesai: schedules.jamSelesai,
      mapel: subjects.mapel,
      classroom: classes.classroom,
      teacherName: users.name,
      weightName: gradeWeights.name,
      weight: gradeWeights.weight,
      jumlah: count(assessments.id),
      rata: avg(assessments.score),
      tertinggi: max(assessments.score),
      terendah: min(assessments.score),
    })
    .from(journals)
    .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
    .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .leftJoin(users, eq(journals.teacherId, users.id))
    .innerJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
    .innerJoin(assessments, eq(assessments.journalId, journals.id))
    .where(and(...conds))
    .groupBy(
      journals.id,
      schedules.id,
      subjects.id,
      classes.id,
      users.name,
      gradeWeights.id,
      gradeWeights.name,
      gradeWeights.weight,
    )
    .orderBy(desc(journals.date), asc(schedules.jamKe), asc(classes.classroom));

  const rows = rawRows.map((row) => ({
    id: row.id,
    scheduleId: row.scheduleId,
    date: row.date,
    materi: row.materi,
    hari: row.hari,
    jamKe: row.jamKe,
    jamMulai: row.jamMulai.slice(0, 5),
    jamSelesai: row.jamSelesai.slice(0, 5),
    mapel: row.mapel,
    classroom: row.classroom,
    teacherName: row.teacherName,
    weightName: row.weightName,
    weight: row.weight,
    jumlah: Number(row.jumlah),
    rata: row.rata ? Number(row.rata) : 0,
    tertinggi: row.tertinggi != null ? Number(row.tertinggi) : 0,
    terendah: row.terendah != null ? Number(row.terendah) : 0,
  }));

  const totalStudents = rows.reduce((acc, r) => acc + r.jumlah, 0);
  const overallAvg =
    totalStudents > 0
      ? rows.reduce((acc, r) => acc + r.rata * r.jumlah, 0) / totalStudents
      : 0;
  const summary = [
    { label: "Total penilaian", value: String(rows.length) },
    { label: "Siswa dinilai", value: String(totalStudents) },
    {
      label: "Rata-rata keseluruhan",
      value: totalStudents > 0 ? overallAvg.toFixed(1) : "-",
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Penilaian</h1>
        <p className="text-xs text-muted-foreground">
          {isAdmin
            ? "Pantau penilaian siswa yang dibuat dari jurnal harian."
            : "Penilaian siswa yang Anda buat saat mengisi jurnal harian."}
        </p>
      </div>

      <AssessmentFilters
        classes={classRows}
        subjects={mapelRows}
        selectedClassroomId={filterClass ?? null}
        selectedMapelId={filterMapel ?? null}
        from={from}
        to={to}
        defaultFrom={defaultFrom}
        defaultTo={defaultTo}
      />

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
          <h2 className="text-sm font-semibold">Daftar penilaian</h2>
          <p className="text-xs text-muted-foreground">
            Periode: {formatDateID(from)} – {formatDateID(to)}
          </p>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-md border border-foreground/30 bg-card">
            <Empty className="rounded-md border-0 py-8">
              <EmptyHeader>
                <EmptyTitle>Belum ada penilaian</EmptyTitle>
                <EmptyDescription>
                  Penilaian muncul di sini setelah Anda menyalakan pilihan
                  &ldquo;Ada penilaian&rdquo; saat mengisi jurnal harian.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <ul className="space-y-2">
            {rows.map((row) => (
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
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary">
                        {row.weightName} ({formatPercent(row.weight)})
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Jam ke-{row.jamKe} · {formatTime(row.jamMulai)}–
                        {formatTime(row.jamSelesai)}
                        {isAdmin && row.teacherName
                          ? ` · ${row.teacherName}`
                          : ""}
                      </span>
                    </div>
                    <p className="line-clamp-2 pt-1 text-sm text-foreground/90">
                      {row.materi}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
                    <p className="text-xs text-muted-foreground">
                      {row.jumlah} siswa dinilai · tertinggi{" "}
                      {row.tertinggi.toFixed(1)} · terendah{" "}
                      {row.terendah.toFixed(1)}
                    </p>
                    <p className="text-sm font-semibold tabular-nums">
                      Rata-rata {row.rata.toFixed(1)}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <AssessmentDetailDialog
                        journalId={row.id}
                        trigger={
                          <Button variant="outline" size="sm">
                            <Eye className="size-4" aria-hidden="true" />
                            Lihat Nilai
                          </Button>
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
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
