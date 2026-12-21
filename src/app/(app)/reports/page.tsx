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
} from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classNaturalOrder } from "@/lib/class-order";
import {
  assessments,
  attendances,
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
import { ReportFilters } from "@/components/report-filters";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Laporan",
};

type SearchParams = {
  from?: string;
  to?: string;
  classroomId?: string;
};

type RecapInstance = {
  journalId: string;
  date: string;
  hari: string;
  jamKe: number;
  mapel: string;
  weightName: string;
  weight: number;
};

type RecapGroup = {
  name: string;
  weight: number;
  instances: (RecapInstance & { label: string })[];
};

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const today = todayISO();
  const defaultFrom = monthStartISO(today);
  const defaultTo = today;
  const from = sp.from || defaultFrom;
  const to = sp.to || defaultTo;

  const classRows = await db
    .select({ id: classes.id, label: classes.classroom })
    .from(classes)
    .orderBy(...classNaturalOrder());

  const selectedClass =
    classRows.find((c) => c.id === sp.classroomId) ?? classRows[0] ?? null;
  const selectedClassId = selectedClass?.id ?? "";
  const selectedClassLabel = selectedClass?.label ?? "";

  if (!selectedClass) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold">Laporan</h1>
          <p className="text-xs text-muted-foreground">
            Rekap kehadiran, jurnal, dan nilai per kelas.
          </p>
        </div>
        <div className="rounded-md border border-foreground/30 bg-card">
          <Empty className="rounded-md border-0 py-8">
            <EmptyHeader>
              <EmptyTitle>Belum ada kelas</EmptyTitle>
              <EmptyDescription>
                Tambahkan kelas di menu Master Data terlebih dahulu untuk
                melihat laporan.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      </div>
    );
  }

  const classConds = [
    eq(schedules.classroomId, selectedClassId),
    gte(attendances.date, from),
    lte(attendances.date, to),
  ];
  const journalConds = [
    eq(schedules.classroomId, selectedClassId),
    gte(journals.date, from),
    lte(journals.date, to),
  ];
  const scoreConds = [
    eq(journals.hasAssessment, true),
    eq(schedules.classroomId, selectedClassId),
    gte(journals.date, from),
    lte(journals.date, to),
  ];

  const [studentRows, attendanceRows, journalRowsRaw, scoreRows] =
    await Promise.all([
      db
        .select({ id: students.id, name: students.name, nis: students.nis })
        .from(students)
        .where(eq(students.classroomId, selectedClassId))
        .orderBy(asc(students.name)),
      db
        .select({
          studentId: attendances.studentId,
          status: attendances.status,
          jumlah: count(),
        })
        .from(attendances)
        .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
        .where(and(...classConds))
        .groupBy(attendances.studentId, attendances.status),
      db
        .select({
          id: journals.id,
          date: journals.date,
          hari: schedules.hari,
          jamKe: schedules.jamKe,
          jamMulai: schedules.jamMulai,
          jamSelesai: schedules.jamSelesai,
          mapel: subjects.mapel,
          teacherName: users.name,
          materi: journals.materi,
          hasAssessment: journals.hasAssessment,
          weightName: gradeWeights.name,
          weight: gradeWeights.weight,
          jumlah: count(assessments.id),
          rata: avg(assessments.score),
        })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
        .leftJoin(users, eq(journals.teacherId, users.id))
        .leftJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
        .leftJoin(assessments, eq(assessments.journalId, journals.id))
        .where(and(...journalConds))
        .groupBy(
          journals.id,
          schedules.id,
          subjects.id,
          users.name,
          gradeWeights.id,
          gradeWeights.name,
          gradeWeights.weight,
        )
        .orderBy(desc(journals.date), asc(schedules.jamKe)),
      db
        .select({
          journalId: journals.id,
          date: journals.date,
          hari: schedules.hari,
          jamKe: schedules.jamKe,
          mapel: subjects.mapel,
          weightName: gradeWeights.name,
          weight: gradeWeights.weight,
          studentId: students.id,
          score: assessments.score,
        })
        .from(assessments)
        .innerJoin(journals, eq(assessments.journalId, journals.id))
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
        .innerJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
        .innerJoin(students, eq(assessments.studentId, students.id))
        .where(and(...scoreConds))
        .orderBy(asc(journals.date), asc(schedules.jamKe), asc(students.name)),
    ]);

  const attendanceByStudent = new Map<
    string,
    { Hadir: number; Sakit: number; Izin: number; Alpa: number }
  >();
  for (const row of attendanceRows) {
    const current = attendanceByStudent.get(row.studentId) ?? {
      Hadir: 0,
      Sakit: 0,
      Izin: 0,
      Alpa: 0,
    };
    current[row.status] = Number(row.jumlah);
    attendanceByStudent.set(row.studentId, current);
  }
  const totalAttendance = attendanceRows.reduce(
    (acc, r) => acc + Number(r.jumlah),
    0,
  );
  const totalHadir = attendanceRows
    .filter((r) => r.status === "Hadir")
    .reduce((acc, r) => acc + Number(r.jumlah), 0);
  const attendancePercent =
    totalAttendance > 0 ? (totalHadir / totalAttendance) * 100 : null;

  const journalRows = journalRowsRaw.map((row) => ({
    id: row.id,
    date: row.date,
    hari: row.hari,
    jamKe: row.jamKe,
    jamMulai: row.jamMulai.slice(0, 5),
    jamSelesai: row.jamSelesai.slice(0, 5),
    mapel: row.mapel,
    teacherName: row.teacherName,
    materi: row.materi,
    hasAssessment: row.hasAssessment,
    weightName: row.weightName,
    weight: row.weight,
    jumlah: Number(row.jumlah),
    rata: row.rata ? Number(row.rata) : null,
  }));

  const instancesById = new Map<string, RecapInstance>();
  for (const row of scoreRows) {
    if (!instancesById.has(row.journalId)) {
      instancesById.set(row.journalId, {
        journalId: row.journalId,
        date: row.date,
        hari: row.hari,
        jamKe: row.jamKe,
        mapel: row.mapel,
        weightName: row.weightName,
        weight: row.weight,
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
      group = { name: inst.weightName, weight: inst.weight, instances: [] };
      groupMap.set(inst.weightName, group);
    }
    group.instances.push({
      ...inst,
      label: `${inst.weightName} ${group.instances.length + 1}`,
    });
  }
  const recapGroups = [...groupMap.values()].sort(
    (a, b) => b.weight - a.weight || a.name.localeCompare(b.name),
  );
  const totalAssessments = recapGroups.reduce(
    (acc, g) => acc + g.instances.length,
    0,
  );
  const scoreMap = new Map<string, number>();
  for (const row of scoreRows) {
    if (row.score != null) {
      scoreMap.set(`${row.journalId}|${row.studentId}`, Number(row.score));
    }
  }

  const summary = [
    {
      label: "Kehadiran kelas",
      value: attendancePercent != null ? `${attendancePercent.toFixed(1)}%` : "-",
    },
    { label: "Jurnal tercatat", value: String(journalRows.length) },
    { label: "Penilaian", value: String(totalAssessments) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Laporan</h1>
        <p className="text-xs text-muted-foreground">
          Rekap kehadiran, jurnal, dan nilai per kelas.
        </p>
      </div>

      <ReportFilters
        classes={classRows}
        selectedClassroomId={selectedClassId}
        from={from}
        to={to}
        defaultFrom={defaultFrom}
        defaultTo={defaultTo}
      />

      <p className="text-xs text-muted-foreground">
        Kelas {selectedClassLabel} · Periode: {formatDateID(from)} –{" "}
        {formatDateID(to)}
      </p>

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
          <h2 className="text-sm font-semibold">Rekap kehadiran</h2>
          <p className="text-xs text-muted-foreground">
            {studentRows.length} siswa · {totalAttendance} presensi tercatat
          </p>
        </div>
        {totalAttendance === 0 ? (
          <div className="rounded-md border border-foreground/30 bg-card">
            <Empty className="rounded-md border-0 py-8">
              <EmptyHeader>
                <EmptyTitle>Belum ada data kehadiran</EmptyTitle>
                <EmptyDescription>
                  Belum ada presensi kelas ini pada periode yang dipilih.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted-foreground sm:hidden">
              Geser tabel ke kanan untuk melihat semua kolom.
            </p>
            <div className="overflow-x-auto rounded-md border border-foreground/30 bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 text-center">No</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead className="text-center">Hadir</TableHead>
                    <TableHead className="text-center">Sakit</TableHead>
                    <TableHead className="text-center">Izin</TableHead>
                    <TableHead className="text-center">Alpa</TableHead>
                    <TableHead className="text-right">Kehadiran</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {studentRows.map((student, index) => {
                    const stat = attendanceByStudent.get(student.id) ?? {
                      Hadir: 0,
                      Sakit: 0,
                      Izin: 0,
                      Alpa: 0,
                    };
                    const total =
                      stat.Hadir + stat.Sakit + stat.Izin + stat.Alpa;
                    return (
                      <TableRow key={student.id}>
                        <TableCell className="text-center text-xs tabular-nums text-muted-foreground">
                          {index + 1}
                        </TableCell>
                        <TableCell className="font-medium whitespace-nowrap">
                          {student.name}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">
                          {stat.Hadir}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">
                          {stat.Sakit}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">
                          {stat.Izin}
                        </TableCell>
                        <TableCell className="text-center tabular-nums">
                          {stat.Alpa}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {total > 0
                            ? `${((stat.Hadir / total) * 100).toFixed(1)}%`
                            : "-"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Rekap jurnal</h2>
          <p className="text-xs text-muted-foreground">
            {journalRows.length} jurnal
          </p>
        </div>
        {journalRows.length === 0 ? (
          <div className="rounded-md border border-foreground/30 bg-card">
            <Empty className="rounded-md border-0 py-8">
              <EmptyHeader>
                <EmptyTitle>Belum ada jurnal</EmptyTitle>
                <EmptyDescription>
                  Belum ada jurnal kelas ini pada periode yang dipilih.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted-foreground sm:hidden">
              Geser tabel ke kanan untuk melihat semua kolom.
            </p>
            <div className="overflow-x-auto rounded-md border border-foreground/30 bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Jam</TableHead>
                    <TableHead>Mapel</TableHead>
                    <TableHead>Guru</TableHead>
                    <TableHead>Materi</TableHead>
                    <TableHead>Penilaian</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {journalRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap">
                        <span className="block">
                          {formatDateID(row.date)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {row.hari}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span className="block">Jam ke-{row.jamKe}</span>
                        <span className="block text-xs text-muted-foreground">
                          {formatTime(row.jamMulai)}–{formatTime(row.jamSelesai)}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {row.mapel}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {row.teacherName ?? (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="max-w-[320px] min-w-[180px] whitespace-normal">
                        <span
                          className="line-clamp-2 text-sm"
                          title={row.materi}
                        >
                          {row.materi}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {row.hasAssessment ? (
                          <div className="space-y-1">
                            <Badge variant="secondary">
                              {row.weightName ?? "Penilaian"}
                              {row.weight != null
                                ? ` (${formatPercent(row.weight)})`
                                : ""}
                            </Badge>
                            <p className="text-xs text-muted-foreground">
                              {row.jumlah} siswa
                              {row.rata != null
                                ? ` · rata-rata ${row.rata.toFixed(1)}`
                                : ""}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Tanpa penilaian
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Rekap nilai</h2>
          <p className="text-xs text-muted-foreground">
            {totalAssessments} penilaian
          </p>
        </div>
        {recapGroups.length === 0 ? (
          <div className="rounded-md border border-foreground/30 bg-card">
            <Empty className="rounded-md border-0 py-8">
              <EmptyHeader>
                <EmptyTitle>Belum ada nilai</EmptyTitle>
                <EmptyDescription>
                  Belum ada penilaian kelas ini pada periode yang dipilih.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted-foreground sm:hidden">
              Geser tabel ke kanan untuk melihat semua penilaian.
            </p>
            <div className="overflow-x-auto rounded-md border border-foreground/30 bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead rowSpan={2} className="w-10 text-center">
                      No
                    </TableHead>
                    <TableHead rowSpan={2} className="min-w-40">
                      Nama
                    </TableHead>
                    {recapGroups.map((group) => (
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
                    {recapGroups.flatMap((group) =>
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
                  {studentRows.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={totalAssessments + 3}
                        className="whitespace-normal py-4 text-center text-xs text-muted-foreground"
                      >
                        Belum ada siswa di kelas ini.
                      </TableCell>
                    </TableRow>
                  ) : (
                    studentRows.map((student, index) => {
                      const scores = recapGroups.flatMap((group) =>
                        group.instances.map((inst) =>
                          scoreMap.get(`${inst.journalId}|${student.id}`),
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
                          {recapGroups.flatMap((group) =>
                            group.instances.map((inst, idx) => {
                              const score = scoreMap.get(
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
          </>
        )}
      </section>
    </div>
  );
}
