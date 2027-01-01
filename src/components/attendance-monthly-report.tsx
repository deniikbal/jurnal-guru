import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatPercent } from "@/lib/format";

export type AttendanceMonthRow = {
  label: string;
  sesi: number;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  total: number;
};

export type AttendanceYearMonth = {
  month: string;
  label: string;
  sesi: number;
  hadir: number;
  total: number;
};

function percent(hadir: number, total: number) {
  return total > 0 ? (hadir / total) * 100 : null;
}

function rowPercent(hadir: number, total: number) {
  const p = percent(hadir, total);
  return p != null ? formatPercent(p) : "-";
}

function RecapTable({
  title,
  nameLabel,
  caption,
  rows,
  totals,
}: {
  title: string;
  nameLabel: string;
  caption: string;
  rows: AttendanceMonthRow[];
  totals: AttendanceMonthRow | null;
}) {
  return (
    <div className="space-y-2">
      <div className="space-y-0.5">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{caption}</p>
      </div>
      {rows.length === 0 ? (
        <div className="rounded-md border border-foreground/30 bg-card p-4 text-xs text-muted-foreground">
          Belum ada presensi pada bulan ini.
        </div>
      ) : (
        <>
          <p className="text-xs text-muted-foreground sm:hidden">
            Geser tabel ke kanan untuk melihat semua kolom.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 text-center">No</TableHead>
                <TableHead>{nameLabel}</TableHead>
                <TableHead className="text-center">Sesi</TableHead>
                <TableHead className="text-center">Hadir</TableHead>
                <TableHead className="text-center">Sakit</TableHead>
                <TableHead className="text-center">Izin</TableHead>
                <TableHead className="text-center">Alpa</TableHead>
                <TableHead className="text-center">Presensi</TableHead>
                <TableHead className="text-right">Kehadiran</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={row.label}>
                  <TableCell className="text-center text-xs tabular-nums text-muted-foreground">
                    {index + 1}
                  </TableCell>
                  <TableCell className="font-medium whitespace-nowrap">
                    {row.label}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.sesi}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.hadir}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.sakit}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.izin}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.alpa}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {row.total}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {rowPercent(row.hadir, row.total)}
                  </TableCell>
                </TableRow>
              ))}
              {totals && (
                <TableRow className="bg-muted/50 font-semibold">
                  <TableCell className="text-center text-xs text-muted-foreground">
                    -
                  </TableCell>
                  <TableCell>Total</TableCell>
                  <TableCell className="text-center tabular-nums">
                    {totals.sesi}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {totals.hadir}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {totals.sakit}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {totals.izin}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {totals.alpa}
                  </TableCell>
                  <TableCell className="text-center tabular-nums">
                    {totals.total}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {rowPercent(totals.hadir, totals.total)}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </>
      )}
    </div>
  );
}

export function AttendanceMonthlyReport({
  monthLabel,
  month,
  perClass,
  perMapel,
  totals,
  yearMonths,
  classQuery,
}: {
  monthLabel: string;
  month: string;
  perClass: AttendanceMonthRow[];
  perMapel: AttendanceMonthRow[];
  totals: AttendanceMonthRow;
  yearMonths: AttendanceYearMonth[];
  classQuery: string | null;
}) {
  const buildHref = (targetMonth: string) => {
    const qs = new URLSearchParams();
    qs.set("month", targetMonth);
    if (classQuery) qs.set("classroomId", classQuery);
    return `/attendance?${qs.toString()}`;
  };

  return (
    <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold">Laporan Bulanan</h2>
          <p className="text-xs text-muted-foreground">
            Periode {monthLabel} · {totals.total} presensi · {totals.sesi} sesi
          </p>
        </div>
        {totals.total > 0 && (
          <Badge variant="outline" className="border-transparent bg-table-header text-table-header-foreground">
            Kehadiran {rowPercent(totals.hadir, totals.total)}
          </Badge>
        )}
      </div>

      <div className="space-y-6 p-4">
        <div className="space-y-2">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold">Ringkasan per Bulan</h3>
            <p className="text-xs text-muted-foreground">
              Januari – Desember {month.slice(0, 4)} · pilih bulan untuk mengganti
              periode laporan
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-12">
            {yearMonths.map((m) => {
              const p = percent(m.hadir, m.total);
              const active = m.month === month;
              return (
                <Link
                  key={m.month}
                  href={buildHref(m.month)}
                  aria-current={active ? "page" : undefined}
                  className={
                    "rounded-md border p-2 text-center transition-colors " +
                    (active
                      ? "border-foreground/40 bg-muted"
                      : "border-foreground/20 hover:bg-muted/50")
                  }
                >
                  <p className="text-xs font-medium">{m.label}</p>
                  <p className="text-sm font-semibold tabular-nums">
                    {p != null ? formatPercent(p) : "-"}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {m.total > 0 ? `${m.total} presensi` : "Belum ada"}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>

        <RecapTable
          title="Per Kelas"
          nameLabel="Kelas"
          caption={`Rekap kehadiran ${monthLabel} per kelas`}
          rows={perClass}
          totals={perClass.length > 0 ? totals : null}
        />

        <RecapTable
          title="Per Mata Pelajaran"
          nameLabel="Mata Pelajaran"
          caption={`Rekap kehadiran ${monthLabel} per mata pelajaran`}
          rows={perMapel}
          totals={null}
        />
      </div>
    </section>
  );
}
