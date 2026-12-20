import Link from "next/link";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { ClipboardCheck } from "lucide-react";
import { isUuid } from "@/lib/ids";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  attendances,
  classes,
  schedules,
  students,
  subjects,
} from "@/lib/db/schema";
import {
  formatDateID,
  formatTime,
  monthStartISO,
  todayISO,
} from "@/lib/format";
import { DAYS } from "@/lib/validations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

type SearchParams = {
  from?: string;
  to?: string;
  classroomId?: string;
};

function statusVariant(status: string) {
  switch (status) {
    case "Hadir":
      return "secondary" as const;
    case "Alpa":
      return "destructive" as const;
    default:
      return "outline" as const;
  }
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
  const from = sp.from || monthStartISO(today);
  const to = sp.to || today;
  const filterClass = isAdmin && isUuid(sp.classroomId) ? sp.classroomId : undefined;

  const scheduleQuery = db
    .select({
      id: schedules.id,
      hari: schedules.hari,
      jamKe: schedules.jamKe,
      jamMulai: schedules.jamMulai,
      jamSelesai: schedules.jamSelesai,
      mapel: subjects.mapel,
      classroom: classes.classroom,
    })
    .from(schedules)
    .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .where(isAdmin ? undefined : eq(schedules.teacherId, session.userId));

  const [scheduleRows, classRows] = await Promise.all([
    scheduleQuery,
    isAdmin
      ? db.select().from(classes).orderBy(asc(classes.classroom))
      : Promise.resolve([]),
  ]);

  const dayIndex = (day: string) => (DAYS as readonly string[]).indexOf(day);
  const scheduleOptions = [...scheduleRows].sort(
    (a, b) =>
      dayIndex(a.hari) - dayIndex(b.hari) ||
      a.jamKe - b.jamKe ||
      a.classroom.localeCompare(b.classroom),
  );

  const conds = [];
  if (!isAdmin) conds.push(eq(schedules.teacherId, session.userId));
  if (from) conds.push(gte(attendances.date, from));
  if (to) conds.push(lte(attendances.date, to));
  if (filterClass) conds.push(eq(schedules.classroomId, filterClass));

  const rows = await db
    .select({
      id: attendances.id,
      date: attendances.date,
      status: attendances.status,
      notes: attendances.notes,
      hari: schedules.hari,
      jamKe: schedules.jamKe,
      jamMulai: schedules.jamMulai,
      jamSelesai: schedules.jamSelesai,
      mapel: subjects.mapel,
      classroom: classes.classroom,
      studentName: students.name,
      nis: students.nis,
    })
    .from(attendances)
    .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
    .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .innerJoin(students, eq(attendances.studentId, students.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(
      desc(attendances.date),
      asc(schedules.jamKe),
      asc(students.name),
    );

  const summary = {
    total: rows.length,
    Hadir: rows.filter((r) => r.status === "Hadir").length,
    Sakit: rows.filter((r) => r.status === "Sakit").length,
    Izin: rows.filter((r) => r.status === "Izin").length,
    Alpa: rows.filter((r) => r.status === "Alpa").length,
  };

  const stats = [
    { label: "Total presensi", value: summary.total },
    { label: "Hadir", value: summary.Hadir },
    { label: "Sakit", value: summary.Sakit },
    { label: "Izin", value: summary.Izin },
    { label: "Alpa", value: summary.Alpa },
  ];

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

      {scheduleOptions.length === 0 ? (
        <div className="rounded-md border border-foreground/30 bg-card p-6 text-xs text-muted-foreground">
          Belum ada jadwal.{" "}
          {isAdmin ? (
            <>
              Tambahkan jadwal dulu di menu{" "}
              <Link href="/schedules" className="font-medium text-foreground underline">
                Jadwal
              </Link>
              .
            </>
          ) : (
            "Anda belum diberi jadwal mengajar."
          )}
        </div>
      ) : (
        <form
          action="/attendance/record"
          method="get"
          className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3"
        >
          <div className="space-y-1">
            <Label htmlFor="scheduleId" className="text-xs">
              Jadwal
            </Label>
            <Select name="scheduleId" defaultValue={scheduleOptions[0].id}>
              <SelectTrigger id="scheduleId" className="w-[320px]">
                <SelectValue placeholder="Pilih jadwal" />
              </SelectTrigger>
              <SelectContent>
                {scheduleOptions.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.hari} jam ke-{s.jamKe} • {s.mapel} • {s.classroom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="date" className="text-xs">
              Tanggal
            </Label>
            <Input
              id="date"
              name="date"
              type="date"
              defaultValue={today}
              className="w-[160px]"
              required
            />
          </div>
          <Button type="submit">
            <ClipboardCheck className="size-4" />
            Catat Kehadiran
          </Button>
        </form>
      )}

      <form
        action="/attendance"
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3"
      >
        <div className="space-y-1">
          <Label htmlFor="from" className="text-xs">
            Dari tanggal
          </Label>
          <Input
            id="from"
            name="from"
            type="date"
            defaultValue={from}
            className="w-[150px]"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="to" className="text-xs">
            Sampai tanggal
          </Label>
          <Input
            id="to"
            name="to"
            type="date"
            defaultValue={to}
            className="w-[150px]"
          />
        </div>
        {isAdmin && (
          <div className="space-y-1">
            <Label htmlFor="filter-class" className="text-xs">
              Kelas
            </Label>
            <Select name="classroomId" defaultValue={filterClass ?? "all"}>
              <SelectTrigger id="filter-class" className="w-[140px]">
                <SelectValue placeholder="Semua kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kelas</SelectItem>
                {classRows.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.classroom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <Button type="submit" variant="secondary">
          Filter
        </Button>
        <Button asChild variant="ghost">
          <Link href="/attendance">Reset</Link>
        </Button>
      </form>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="pb-2">
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{stat.value}</CardTitle>
            </CardHeader>
            <CardContent />
          </Card>
        ))}
      </div>

      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">
          Periode: {formatDateID(from)} – {formatDateID(to)}
        </p>
        
          <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Hari</TableHead>
                  <TableHead>Jam ke</TableHead>
                  <TableHead>Jam</TableHead>
                  <TableHead>Mata Pelajaran</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Siswa</TableHead>
                  <TableHead>NIS</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Catatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
{rows.length === 0 ? (
<TableRow className="hover:bg-transparent">
  <TableCell colSpan={10} className="whitespace-normal p-0">
    <Empty className="rounded-md border-0 py-8">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ClipboardCheck aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Belum ada data kehadiran</EmptyTitle>
        <EmptyDescription>Pilih jadwal dan tanggal di atas, lalu klik &ldquo;Catat Kehadiran&rdquo;.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  </TableCell>
</TableRow>
) : (
rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatDateID(row.date)}
                    </TableCell>
                    <TableCell>{row.hari}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{row.jamKe}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatTime(row.jamMulai)} – {formatTime(row.jamSelesai)}
                    </TableCell>
                    <TableCell>{row.mapel}</TableCell>
                    <TableCell>{row.classroom}</TableCell>
                    <TableCell className="font-medium">
                      {row.studentName}
                    </TableCell>
                    <TableCell>{row.nis}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(row.status)}>
                        {row.status}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className="max-w-[220px] truncate text-muted-foreground"
                      title={row.notes ?? ""}
                    >
                      {row.notes || "-"}
                    </TableCell>
                  </TableRow>
                ))
)}
</TableBody>
            </Table>
          </div>
        
      </div>
    </div>
  );
}
