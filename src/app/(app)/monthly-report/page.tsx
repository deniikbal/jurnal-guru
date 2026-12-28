import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import {
  CalendarDays,
  Calculator,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  Download,
  NotebookPen,
  Users,
} from "lucide-react";

import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { isUuid } from "@/lib/ids";
import { formatPercent } from "@/lib/format";
import {
  formatDateShortID,
  getMonthlyReportData,
  normalizeMonth,
} from "@/lib/monthly-report";
import { MonthlyReportFilters } from "@/components/monthly-report-filters";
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
  title: "Laporan Bulanan",
};

type SearchParams = {
  month?: string;
  teacherId?: string;
};

function formatNumberID(value: number) {
  return value.toFixed(1).replace(".", ",");
}

export default async function MonthlyReportPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const sp = await searchParams;
  const month = normalizeMonth(sp.month);

  const userRows = isAdmin
    ? await db
        .select({ id: users.id, name: users.name, role: users.role })
        .from(users)
        .where(eq(users.isActive, true))
        .orderBy(asc(users.name))
    : [];
  const teacherOptions = userRows.map((u) => ({
    id: u.id,
    label: u.role === "admin" ? `${u.name} (Admin)` : u.name,
  }));

  const teacherId =
    isAdmin && isUuid(sp.teacherId ?? "")
      ? (sp.teacherId as string)
      : session.userId;

  const data = await getMonthlyReportData(teacherId, month);

  if (!data) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold">Laporan Bulanan</h1>
          <p className="text-xs text-muted-foreground">
            Laporan kinerja bulanan guru dalam format PDF siap cetak.
          </p>
        </div>
        <div className="overflow-hidden rounded-md border border-foreground/30 bg-card">
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Data guru tidak ditemukan</EmptyTitle>
              <EmptyDescription>
                Pilih guru lain atau hubungi admin.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      </div>
    );
  }

  const s = data.summary;
  const a = data.attendance;
  const pdfHref = `/api/monthly-report/pdf?month=${month}${
    isAdmin ? `&teacherId=${teacherId}` : ""
  }`;

  const summary = [
    {
      label: "Jurnal tercatat",
      value: String(s.totalJournals),
      hint: `${s.classesTaught.length} kelas · ${s.mapelTaught.length} mapel`,
      icon: NotebookPen,
    },
    {
      label: "Dengan penilaian",
      value: String(s.journalsWithAssessment),
      hint:
        s.totalJournals > 0
          ? formatPercent((s.journalsWithAssessment / s.totalJournals) * 100)
          : "Belum ada jurnal",
      icon: ClipboardList,
    },
    {
      label: "Rata-rata nilai",
      value: s.averageScore != null ? formatNumberID(s.averageScore) : "-",
      hint:
        s.scoreTotal > 0 ? `${s.scoreTotal} nilai tercatat` : "Belum ada nilai",
      icon: Calculator,
    },
    {
      label: "Sesi presensi",
      value: String(a.sessions),
      hint:
        a.totals.total > 0
          ? `${a.totals.total} presensi siswa`
          : "Belum ada presensi",
      icon: ClipboardCheck,
    },
    {
      label: "Kehadiran siswa",
      value: a.percent != null ? formatPercent(a.percent) : "-",
      hint:
        a.totals.total > 0
          ? `${a.totals.Hadir} hadir · ${a.totals.Sakit} sakit · ${a.totals.Izin} izin · ${a.totals.Alpa} alpa`
          : "Belum ada presensi",
      icon: CircleCheck,
    },
  ];

  const assessments = data.journals.filter((j) => j.hasAssessment);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Laporan Bulanan</h1>
          <p className="text-xs text-muted-foreground">
            Laporan kinerja bulanan guru dalam format PDF siap cetak.
          </p>
        </div>
        <Button asChild>
          <a href={pdfHref}>
            <Download aria-hidden="true" />
            Unduh PDF
          </a>
        </Button>
      </div>

      <MonthlyReportFilters
        month={month}
        teacherId={teacherId}
        teachers={teacherOptions}
        showTeacher={isAdmin}
      />

      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">
          {data.teacher.name}
        </span>
        <span aria-hidden="true">·</span>
        <span>{data.periodLabel}</span>
        {data.waliKelas.length > 0 ? (
          <>
            <span aria-hidden="true">·</span>
            <span>Wali Kelas {data.waliKelas.join(", ")}</span>
          </>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {summary.map((stat, index) => {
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

      {/* Rincian Jurnal */}
      <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex items-center gap-2.5 border-b border-foreground/25 bg-muted px-4 py-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
            <NotebookPen className="size-4" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Rincian Jurnal Mengajar</h2>
            <p className="text-xs text-muted-foreground">
              {data.journals.length} jurnal · {data.periodLabel}
            </p>
          </div>
        </div>
        {data.journals.length === 0 ? (
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada jurnal</EmptyTitle>
              <EmptyDescription>
                Belum ada jurnal mengajar pada periode ini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <p className="px-4 pt-3 text-xs text-muted-foreground sm:hidden">
              Geser tabel ke kanan untuk melihat semua kolom.
            </p>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 text-center">No</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead className="text-center">Jam ke</TableHead>
                    <TableHead>Mapel</TableHead>
                    <TableHead>Kelas</TableHead>
                    <TableHead>Materi</TableHead>
                    <TableHead>Penilaian</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.journals.map((row, index) => (
                    <TableRow key={row.id}>
                      <TableCell className="text-center tabular-nums">
                        {index + 1}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDateShortID(row.date)}
                      </TableCell>
                      <TableCell className="text-center tabular-nums">
                        {row.jamKe}
                      </TableCell>
                      <TableCell>{row.mapel}</TableCell>
                      <TableCell>{row.classroom ?? "-"}</TableCell>
                      <TableCell className="min-w-[200px]">
                        {row.materi}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {row.hasAssessment
                          ? `${
                              row.assessmentName ?? row.weightName ?? "Penilaian"
                            }${row.weight != null ? ` (${row.weight}%)` : ""} · ${
                              row.jumlah > 0 ? `${row.jumlah} siswa` : "belum dinilai"
                            }${row.rata != null ? ` · rata ${formatNumberID(row.rata)}` : ""}`
                          : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      {/* Rekap Kehadiran */}
      <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex items-center gap-2.5 border-b border-foreground/25 bg-muted px-4 py-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
            <Users className="size-4" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">
              Rekap Kehadiran Siswa per Kelas
            </h2>
            <p className="text-xs text-muted-foreground">
              {a.sessions} sesi · {a.totals.total} presensi tercatat
            </p>
          </div>
        </div>
        {a.byClass.length === 0 ? (
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada presensi</EmptyTitle>
              <EmptyDescription>
                Belum ada presensi siswa pada periode ini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kelas</TableHead>
                  <TableHead className="text-center">Sesi</TableHead>
                  <TableHead className="text-center">Hadir</TableHead>
                  <TableHead className="text-center">Sakit</TableHead>
                  <TableHead className="text-center">Izin</TableHead>
                  <TableHead className="text-center">Alpa</TableHead>
                  <TableHead className="text-right">% Hadir</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {a.byClass.map((row) => (
                  <TableRow key={row.classroom}>
                    <TableCell className="font-medium">
                      {row.classroom}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {row.sesi}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {row.Hadir}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {row.Sakit}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {row.Izin}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {row.Alpa}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.percent != null ? formatPercent(row.percent) : "-"}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/50 font-medium">
                  <TableCell>Total</TableCell>
                  <TableCell className="text-center tabular-nums">
                    {a.sessions}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {a.totals.Hadir}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {a.totals.Sakit}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {a.totals.Izin}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {a.totals.Alpa}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.percent != null ? formatPercent(a.percent) : "-"}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* Rekap Penilaian */}
      <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex items-center gap-2.5 border-b border-foreground/25 bg-muted px-4 py-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
            <ClipboardList className="size-4" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Rekap Penilaian</h2>
            <p className="text-xs text-muted-foreground">
              {assessments.length} penilaian · {s.scoreTotal} nilai
            </p>
          </div>
        </div>
        {assessments.length === 0 ? (
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada penilaian</EmptyTitle>
              <EmptyDescription>
                Belum ada penilaian pada periode ini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10 text-center">No</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Mapel</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Jenis Penilaian</TableHead>
                  <TableHead className="text-center">Bobot</TableHead>
                  <TableHead className="text-center">Dinilai</TableHead>
                  <TableHead className="text-right">Rata-rata</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assessments.map((row, index) => (
                  <TableRow key={row.id}>
                    <TableCell className="text-center tabular-nums">
                      {index + 1}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDateShortID(row.date)}
                    </TableCell>
                    <TableCell>{row.mapel}</TableCell>
                    <TableCell>{row.classroom ?? "-"}</TableCell>
                    <TableCell>
                      {row.assessmentName ?? row.weightName ?? "Penilaian"}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {row.weight != null ? `${row.weight}%` : "-"}
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {row.jumlah > 0 ? row.jumlah : "-"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.rata != null ? formatNumberID(row.rata) : "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* Jadwal mingguan */}
      <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex items-center gap-2.5 border-b border-foreground/25 bg-muted px-4 py-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
            <CalendarDays className="size-4" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">
              Beban Mengajar Mingguan
            </h2>
            <p className="text-xs text-muted-foreground">
              {s.weeklySessions} jadwal · {formatNumberID(s.weeklyHours)} jam
              per minggu
            </p>
          </div>
        </div>
        {data.schedules.length === 0 ? (
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada jadwal</EmptyTitle>
              <EmptyDescription>
                Belum ada jadwal mengajar untuk guru ini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hari</TableHead>
                  <TableHead className="text-center">Jam ke</TableHead>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Mapel</TableHead>
                  <TableHead>Kelas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.schedules.map((row, index) => (
                  <TableRow key={`${row.hari}-${row.jamKe}-${index}`}>
                    <TableCell>{row.hari}</TableCell>
                    <TableCell className="text-center tabular-nums">
                      {row.jamKe}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {row.jamMulai}–{row.jamSelesai}
                    </TableCell>
                    <TableCell>{row.mapel}</TableCell>
                    <TableCell>{row.classroom ?? "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
