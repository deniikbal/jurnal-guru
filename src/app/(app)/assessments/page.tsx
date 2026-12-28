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
  max,
  min,
  sql,
} from "drizzle-orm";
import {
  Calculator,
  CalendarDays,
  ClipboardList,
  Pencil,
  School,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { isUuid } from "@/lib/ids";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { taughtSubjectIds } from "@/lib/teacher-scope";
import {
  classNaturalOrder,
  sortClassesNatural,
} from "@/lib/class-order";
import {
  assessmentNames,
  assessments,
  classes,
  gradeWeights,
  journals,
  schedules,
  students,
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
import { cn } from "@/lib/utils";
import { AssessmentCatalogManager } from "@/components/assessment-catalog-manager";
import { AssessmentFilters } from "@/components/assessment-filters";
import { AssessmentScoreDialog } from "@/components/assessment-score-dialog";
import { AssessmentsTabs } from "@/components/assessments-tabs";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Penilaian",
};

type SearchParams = {
  from?: string;
  to?: string;
  classroomId?: string;
  mapelId?: string;
  tab?: string;
  page?: string;
};

const PAGE_SIZE = 10;

type RecapInstance = {
  journalId: string;
  date: string;
  hari: string;
  jamKe: number;
  mapel: string;
  assessmentName: string | null;
  weightName: string;
  weight: number;
  materi: string;
};

type RecapGroup = {
  name: string;
  weight: number;
  instances: (RecapInstance & { label: string })[];
};

export default async function AssessmentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const guruSubjectIds = isAdmin ? [] : await taughtSubjectIds(session.userId);
  const canManageCatalog = isAdmin || guruSubjectIds.length > 0;
  const sp = await searchParams;
  const today = todayISO();
  const defaultFrom = monthStartISO(today);
  const defaultTo = today;
  const from = sp.from || defaultFrom;
  const to = sp.to || defaultTo;
  const filterClass = isUuid(sp.classroomId) ? sp.classroomId : undefined;
  const filterMapel = isUuid(sp.mapelId) ? sp.mapelId : undefined;
  const activeTab =
    sp.tab === "rekap"
      ? "rekap"
      : sp.tab === "penilaian"
        ? "penilaian"
        : "daftar";

  const teacherScope = isAdmin
    ? undefined
    : eq(schedules.teacherId, session.userId);

  const [classRowsRaw, mapelRows] = await Promise.all([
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
  const classRows = sortClassesNatural(classRowsRaw);

  const conds = [eq(journals.hasAssessment, true)];
  if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
  if (from) conds.push(gte(journals.date, from));
  if (to) conds.push(lte(journals.date, to));
  if (filterClass) conds.push(eq(schedules.classroomId, filterClass));
  if (filterMapel) conds.push(eq(schedules.mapelId, filterMapel));

  const [scoreRow] = await db
    .select({
      totalPenilaian: sql<number>`count(distinct ${journals.id})`.mapWith(
        Number,
      ),
      totalNilai: count(assessments.id),
      rata: avg(assessments.score),
      tertinggi: max(assessments.score),
      terendah: min(assessments.score),
    })
    .from(assessments)
    .innerJoin(journals, eq(assessments.journalId, journals.id))
    .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
    .where(and(...conds));

  const totalItems = Number(scoreRow?.totalPenilaian ?? 0);
  const totalNilai = Number(scoreRow?.totalNilai ?? 0);
  const overallAvg =
    scoreRow?.rata != null ? Number(scoreRow.rata) : null;
  const highestScore =
    scoreRow?.tertinggi != null ? Number(scoreRow.tertinggi) : null;
  const lowestScore =
    scoreRow?.terendah != null ? Number(scoreRow.terendah) : null;

  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const parsedPage = Number.parseInt(String(sp.page ?? ""), 10);
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.min(parsedPage, totalPages)
      : 1;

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
      assessmentName: assessmentNames.name,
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
    .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
    .innerJoin(assessments, eq(assessments.journalId, journals.id))
    .where(and(...conds))
    .groupBy(
      journals.id,
      schedules.id,
      subjects.id,
      classes.id,
      users.name,
      assessmentNames.id,
      assessmentNames.name,
      gradeWeights.id,
      gradeWeights.name,
      gradeWeights.weight,
    )
    .orderBy(desc(journals.date), asc(schedules.jamKe), ...classNaturalOrder())
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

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
    assessmentName: row.assessmentName,
    weightName: row.weightName,
    weight: row.weight,
    jumlah: Number(row.jumlah),
    rata: row.rata ? Number(row.rata) : 0,
    tertinggi: row.tertinggi != null ? Number(row.tertinggi) : 0,
    terendah: row.terendah != null ? Number(row.terendah) : 0,
  }));

  const stats = [
    {
      label: "Total penilaian",
      value: String(totalItems),
      hint: "Periode terpilih",
      icon: ClipboardList,
    },
    {
      label: "Siswa dinilai",
      value: String(totalNilai),
      hint: `${totalItems} penilaian`,
      icon: Users,
    },
    {
      label: "Rata-rata keseluruhan",
      value: overallAvg !== null ? overallAvg.toFixed(1) : "-",
      hint: totalNilai > 0 ? `Dari ${totalNilai} nilai` : "Belum ada nilai",
      icon: Calculator,
    },
    {
      label: "Nilai tertinggi",
      value: highestScore !== null ? highestScore.toFixed(1) : "-",
      hint: "Nilai maksimum",
      icon: TrendingUp,
    },
    {
      label: "Nilai terendah",
      value: lowestScore !== null ? lowestScore.toFixed(1) : "-",
      hint: "Nilai minimum",
      icon: TrendingDown,
    },
  ];

  const recapRows = await db
    .select({
      journalId: journals.id,
      date: journals.date,
      hari: schedules.hari,
      jamKe: schedules.jamKe,
      materi: journals.materi,
      mapel: subjects.mapel,
      classroomId: classes.id,
      classroom: classes.classroom,
      assessmentName: assessmentNames.name,
      weightName: gradeWeights.name,
      weight: gradeWeights.weight,
      studentId: students.id,
      score: assessments.score,
    })
    .from(assessments)
    .innerJoin(journals, eq(assessments.journalId, journals.id))
    .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
    .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .innerJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
    .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
    .innerJoin(students, eq(assessments.studentId, students.id))
    .where(and(...conds))
    .orderBy(asc(journals.date), asc(schedules.jamKe), asc(students.name));

  const recapClassIds = [...new Set(recapRows.map((r) => r.classroomId))];
  const studentRows =
    recapClassIds.length > 0
      ? await db
          .select({
            id: students.id,
            name: students.name,
            nis: students.nis,
            classroomId: students.classroomId,
          })
          .from(students)
          .where(inArray(students.classroomId, recapClassIds))
          .orderBy(asc(students.name))
      : [];

  const recapSections = recapClassIds
    .map((classId) => {
      const classRecapRows = recapRows.filter(
        (r) => r.classroomId === classId,
      );
      if (classRecapRows.length === 0) return null;
      const classroom = classRecapRows[0].classroom;

      const instancesById = new Map<string, RecapInstance>();
      for (const r of classRecapRows) {
        if (!instancesById.has(r.journalId)) {
          instancesById.set(r.journalId, {
            journalId: r.journalId,
            date: r.date,
            hari: r.hari,
            jamKe: r.jamKe,
            mapel: r.mapel,
            assessmentName: r.assessmentName,
            weightName: r.weightName,
            weight: r.weight,
            materi: r.materi,
          });
        }
      }

      const groupMap = new Map<string, RecapGroup>();
      const sortedInstances = [...instancesById.values()].sort(
        (a, b) =>
          a.weightName.localeCompare(b.weightName) ||
          a.date.localeCompare(b.date) ||
          a.jamKe - b.jamKe ||
          a.mapel.localeCompare(b.mapel),
      );
      for (const inst of sortedInstances) {
        let group = groupMap.get(inst.weightName);
        if (!group) {
          group = {
            name: inst.weightName,
            weight: inst.weight,
            instances: [],
          };
          groupMap.set(inst.weightName, group);
        }
        const fallbackNumber = group.instances.filter(
          (item) => !item.assessmentName,
        ).length;
        group.instances.push({
          ...inst,
          label:
            inst.assessmentName ??
            `${inst.weightName} ${fallbackNumber + 1}`,
        });
      }
      const groups = [...groupMap.values()].sort(
        (a, b) => b.weight - a.weight || a.name.localeCompare(b.name),
      );
      const totalInstances = groups.reduce(
        (acc, g) => acc + g.instances.length,
        0,
      );

      const classStudents = studentRows.filter(
        (s) => s.classroomId === classId,
      );
      const scoreMap = new Map<string, number>();
      for (const r of classRecapRows) {
        if (r.score != null) {
          scoreMap.set(`${r.journalId}|${r.studentId}`, Number(r.score));
        }
      }

      return {
        classId,
        classroom,
        students: classStudents,
        groups,
        totalInstances,
        scoreMap,
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null)
    .sort((a, b) => a.classroom.localeCompare(b.classroom));

  const tabQ = new URLSearchParams();
  if (sp.from) tabQ.set("from", sp.from);
  if (sp.to) tabQ.set("to", sp.to);
  if (filterClass) tabQ.set("classroomId", filterClass);
  if (filterMapel) tabQ.set("mapelId", filterMapel);
  const tabQuery = tabQ.toString();

  const weightOptions = await db
    .select({
      id: gradeWeights.id,
      name: gradeWeights.name,
      weight: gradeWeights.weight,
      mapel: subjects.mapel,
    })
    .from(gradeWeights)
    .innerJoin(subjects, eq(gradeWeights.subjectId, subjects.id))
    .where(
      isAdmin
        ? undefined
        : guruSubjectIds.length
          ? inArray(gradeWeights.subjectId, guruSubjectIds)
          : sql`false`,
    )
    .orderBy(
      asc(subjects.mapel),
      desc(gradeWeights.weight),
      asc(gradeWeights.name),
    );

  const catalogScope = isAdmin
    ? undefined
    : guruSubjectIds.length
      ? inArray(gradeWeights.subjectId, guruSubjectIds)
      : sql`false`;
  const catalogWhere = and(
    catalogScope,
    filterMapel ? eq(gradeWeights.subjectId, filterMapel) : undefined,
  );
  const [catalogCountRow] = await db
    .select({ total: count() })
    .from(assessmentNames)
    .innerJoin(
      gradeWeights,
      eq(assessmentNames.gradeWeightId, gradeWeights.id),
    )
    .where(catalogWhere);
  const catalogTotal = Number(catalogCountRow?.total ?? 0);
  const catalogTotalPages = Math.max(1, Math.ceil(catalogTotal / PAGE_SIZE));
  const catalogPage =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.min(parsedPage, catalogTotalPages)
      : 1;
  const catalogRows = await db
    .select({
      id: assessmentNames.id,
      name: assessmentNames.name,
      gradeWeightId: assessmentNames.gradeWeightId,
      weightName: gradeWeights.name,
      weight: gradeWeights.weight,
      mapel: subjects.mapel,
      used: count(journals.id),
    })
    .from(assessmentNames)
    .innerJoin(
      gradeWeights,
      eq(assessmentNames.gradeWeightId, gradeWeights.id),
    )
    .innerJoin(subjects, eq(gradeWeights.subjectId, subjects.id))
    .leftJoin(journals, eq(journals.assessmentNameId, assessmentNames.id))
    .where(catalogWhere)
    .groupBy(
      assessmentNames.id,
      assessmentNames.name,
      assessmentNames.gradeWeightId,
      gradeWeights.name,
      gradeWeights.weight,
      subjects.mapel,
    )
    .orderBy(
      asc(subjects.mapel),
      desc(gradeWeights.weight),
      asc(gradeWeights.name),
      asc(assessmentNames.name),
    )
    .limit(PAGE_SIZE)
    .offset((catalogPage - 1) * PAGE_SIZE);

  const catalogQ = new URLSearchParams(tabQ);
  catalogQ.set("tab", "penilaian");
  const catalogContent = (
    <AssessmentCatalogManager
      items={catalogRows.map((row) => ({
        ...row,
        used: Number(row.used),
      }))}
      weights={weightOptions.map((row) => ({
        id: row.id,
        label: `${row.mapel} · ${row.name} (${formatPercent(row.weight)})`,
      }))}
      canManage={canManageCatalog}
      page={catalogPage}
      totalPages={catalogTotalPages}
      pageSize={PAGE_SIZE}
      totalItems={catalogTotal}
      query={catalogQ.toString()}
    />
  );

  const daftarContent = (
    <div className="space-y-5">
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
            <h2 className="text-sm font-semibold">Daftar Penilaian</h2>
            <p className="text-xs text-muted-foreground">
              Total {totalItems} penilaian · Periode: {formatDateID(from)} –{" "}
              {formatDateID(to)}
            </p>
          </div>
        </div>

        {rows.length === 0 ? (
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada penilaian</EmptyTitle>
              <EmptyDescription>
                Penilaian muncul di sini setelah Anda menyalakan pilihan
                &ldquo;Ada penilaian&rdquo; saat mengisi jurnal harian.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <ul className="divide-y divide-foreground/15">
              {rows.map((row) => (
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
                        <Badge variant="secondary">
                          {row.assessmentName ?? row.weightName} ({formatPercent(row.weight)})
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
                    <p className="text-xs text-muted-foreground sm:text-right">
                      {row.jumlah} siswa dinilai · tertinggi{" "}
                      {row.tertinggi.toFixed(1)} · terendah{" "}
                      {row.terendah.toFixed(1)}
                    </p>
                    <p className="text-sm font-semibold tabular-nums">
                      Rata-rata {row.rata.toFixed(1)}
                    </p>
                    <AssessmentScoreDialog
                      journalId={row.id}
                      trigger={
                        <Button variant="outline" size="sm">
                          <Pencil className="size-4" aria-hidden="true" />
                          Isi Nilai
                        </Button>
                      }
                    />
                  </div>
                </li>
              ))}
            </ul>
            {totalItems > 0 && (
              <ListPagination
                basePath="/assessments"
                itemLabel="penilaian"
                page={page}
                totalPages={totalPages}
                pageSize={PAGE_SIZE}
                totalItems={totalItems}
                query={tabQuery}
              />
            )}
          </>
        )}
      </section>
    </div>
  );

  const rekapContent = (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">Rekap Nilai per Kelas</h2>
        <p className="text-xs text-muted-foreground">
          Periode: {formatDateID(from)} – {formatDateID(to)}
        </p>
      </div>

      {recapSections.length === 0 ? (
        <div className="overflow-hidden rounded-md border border-foreground/30 bg-card">
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada nilai untuk direkap</EmptyTitle>
              <EmptyDescription>
                Nilai akan muncul di rekap ini setelah penilaian diisi lewat
                jurnal harian atau menu Daftar Nilai.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      ) : (
        <>
          <p className="text-xs text-muted-foreground sm:hidden">
            Geser tabel ke kanan untuk melihat semua penilaian.
          </p>
          {recapSections.map((section) => (
            <div
              key={section.classId}
              className="w-full min-w-0 overflow-hidden rounded-md border border-foreground/30 bg-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
                    <School className="size-4" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-semibold">
                      Kelas {section.classroom}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {section.students.length} siswa · {section.totalInstances}{" "}
                      penilaian
                    </p>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead rowSpan={2} className="w-10 text-center">
                        No
                      </TableHead>
                      <TableHead rowSpan={2} className="min-w-40">
                        Nama
                      </TableHead>
                      {section.groups.map((group) => (
                        <TableHead
                          key={group.name}
                          colSpan={group.instances.length}
                          className="border-l border-foreground/20 text-center"
                        >
                          {group.name}
                        </TableHead>
                      ))}
                      <TableHead
                        rowSpan={2}
                        className="border-l border-foreground/20 text-right"
                      >
                        Rata-rata
                      </TableHead>
                    </TableRow>
                    <TableRow>
                      {section.groups.flatMap((group) =>
                        group.instances.map((inst, idx) => (
                          <TableHead
                            key={inst.journalId}
                            title={`${inst.label} · ${inst.mapel} · ${formatDateID(inst.date)}`}
                            className={cn(
                              "text-center text-[11px] font-medium whitespace-nowrap",
                              idx === 0 && "border-l border-foreground/20",
                            )}
                          >
                            {inst.label}
                          </TableHead>
                        )),
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {section.students.length === 0 ? (
                      <TableRow className="hover:bg-transparent">
                        <TableCell
                          colSpan={section.totalInstances + 3}
                          className="whitespace-normal py-4 text-center text-xs text-muted-foreground"
                        >
                          Belum ada siswa di kelas ini.
                        </TableCell>
                      </TableRow>
                    ) : (
                      section.students.map((student, index) => {
                        const scores = section.groups.flatMap((group) =>
                          group.instances.map((inst) =>
                            section.scoreMap.get(
                              `${inst.journalId}|${student.id}`,
                            ),
                          ),
                        );
                        const filled = scores.filter(
                          (v): v is number => v != null,
                        );
                        const avgValue =
                          filled.length > 0
                            ? filled.reduce((a, b) => a + b, 0) / filled.length
                            : null;
                        return (
                          <TableRow key={student.id}>
                            <TableCell className="text-center text-xs tabular-nums text-muted-foreground">
                              {index + 1}
                            </TableCell>
                            <TableCell className="font-medium whitespace-nowrap">
                              {student.name}
                            </TableCell>
                            {section.groups.flatMap((group) =>
                              group.instances.map((inst, idx) => {
                                const score = section.scoreMap.get(
                                  `${inst.journalId}|${student.id}`,
                                );
                                return (
                                  <TableCell
                                    key={inst.journalId}
                                    className={cn(
                                      "text-center tabular-nums",
                                      idx === 0 &&
                                        "border-l border-foreground/20",
                                    )}
                                  >
                                    {score != null ? (
                                      score
                                    ) : (
                                      <span className="text-muted-foreground">
                                        -
                                      </span>
                                    )}
                                  </TableCell>
                                );
                              }),
                            )}
                            <TableCell className="border-l border-foreground/20 text-right font-semibold tabular-nums">
                              {avgValue != null ? avgValue.toFixed(1) : "-"}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Penilaian</h1>
        <p className="text-xs text-muted-foreground">
          {isAdmin
            ? "Buat nama penilaian, hubungkan ke bobot nilai, lalu pantau nilai siswa dari jurnal harian."
            : "Penilaian siswa yang diisi dari jurnal harian. Nama penilaian dikelola admin."}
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
        tab={activeTab}
      />

      <AssessmentsTabs
        tab={activeTab}
        query={tabQuery}
        daftar={daftarContent}
        rekap={rekapContent}
        catalog={catalogContent}
      />
    </div>
  );
}
