import Link from "next/link";
import { and, asc, avg, count, desc, eq, gte, lte } from "drizzle-orm";
import { NotebookPen, Pencil } from "lucide-react";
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

export default async function JournalsPage({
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

  const [scheduleRows, classRows] = await Promise.all([
    db
      .select({
        id: schedules.id,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        mapel: subjects.mapel,
        classroom: classes.classroom,
      })
      .from(schedules)
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .innerJoin(classes, eq(schedules.classroomId, classes.id))
      .where(isAdmin ? undefined : eq(schedules.teacherId, session.userId)),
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
        <form
          action="/journals/record"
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
            <NotebookPen className="size-4" />
            Isi Jurnal
          </Button>
        </form>
      )}

      <form
        action="/journals"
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
          <Link href="/journals">Reset</Link>
        </Button>
      </form>

      <div className="grid gap-4 sm:grid-cols-3">
        {summary.map((stat) => (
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
                  <TableHead>Guru</TableHead>
                  <TableHead>Materi</TableHead>
                  <TableHead>Penilaian</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
{rows.length === 0 ? (
<TableRow className="hover:bg-transparent">
  <TableCell colSpan={10} className="whitespace-normal p-0">
    <Empty className="rounded-md border-0 py-8">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <NotebookPen aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Belum ada jurnal</EmptyTitle>
        <EmptyDescription>Pilih jadwal dan tanggal di atas, lalu klik &ldquo;Isi Jurnal&rdquo;.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  </TableCell>
</TableRow>
) : (
rows.map((row) => {
                  const stat = statsByJournal.get(row.id);
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatDateID(row.date)}
                      </TableCell>
                      <TableCell>{row.hari}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{row.jamKe}</Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatTime(row.jamMulai)} –{" "}
                        {formatTime(row.jamSelesai)}
                      </TableCell>
                      <TableCell>{row.mapel}</TableCell>
                      <TableCell>{row.classroom}</TableCell>
                      <TableCell>
                        {row.teacherName ?? (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell
                        className="max-w-[260px] truncate"
                        title={row.materi}
                      >
                        {row.materi}
                      </TableCell>
                      <TableCell>
                        {row.hasAssessment ? (
                          <div className="space-y-0.5">
                            <Badge variant="secondary">Ada</Badge>
                            <p className="text-xs text-muted-foreground whitespace-nowrap">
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
                          </div>
                        ) : (
                          <Badge variant="outline">Tidak</Badge>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <Button
                          asChild
                          variant="ghost"
                          size="icon-xs"
                          title="Edit jurnal"
                        >
                          <Link
                            href={`/journals/record?scheduleId=${row.scheduleId}&date=${row.date}`}
                            aria-label="Edit jurnal"
                          >
                            <Pencil className="size-4" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
)}
</TableBody>
            </Table>
          </div>
        
      </div>
    </div>
  );
}
