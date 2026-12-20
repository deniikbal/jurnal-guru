import Link from "next/link";
import { and, count, desc, eq, gte, lte } from "drizzle-orm";
import { BookOpen } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { countTeachers } from "@/lib/queries";
import { db } from "@/lib/db";
import {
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
  EmptyMedia,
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

export default async function DashboardPage() {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const today = todayISO();
  const monthStart = monthStartISO(today);

  const ownerFilter = isAdmin
    ? undefined
    : eq(schedules.teacherId, session.userId);

  const [monthRows, totalRows, assessedRows, recent, teachers] =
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
        .select({
          id: journals.id,
          date: journals.date,
          materi: journals.materi,
          hasAssessment: journals.hasAssessment,
          jamKe: schedules.jamKe,
          mapel: subjects.mapel,
          classroom: classes.classroom,
          teacherName: users.name,
          assessmentName: gradeWeights.name,
          assessmentWeight: gradeWeights.weight,
        })
        .from(journals)
        .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
        .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
        .innerJoin(classes, eq(schedules.classroomId, classes.id))
        .leftJoin(users, eq(journals.teacherId, users.id))
        .leftJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
        .where(ownerFilter)
        .orderBy(desc(journals.date), desc(journals.createdAt))
        .limit(6),
      isAdmin ? countTeachers(true) : Promise.resolve(0),
    ]);

  const monthCount = Number(monthRows[0]?.value ?? 0);
  const totalCount = Number(totalRows[0]?.value ?? 0);
  const assessedCount = Number(assessedRows[0]?.value ?? 0);

  const cards = isAdmin
    ? [
        { label: "Guru aktif", value: teachers, desc: "Akun guru yang aktif" },
        {
          label: "Jurnal bulan ini",
          value: monthCount,
          desc: `${formatDateID(monthStart)} – ${formatDateID(today)}`,
        },
        {
          label: "Total jurnal",
          value: totalCount,
          desc: "Seluruh jurnal yang tercatat",
        },
      ]
    : [
        {
          label: "Jurnal bulan ini",
          value: monthCount,
          desc: `${formatDateID(monthStart)} – ${formatDateID(today)}`,
        },
        {
          label: "Total jurnal",
          value: totalCount,
          desc: "Seluruh jurnal yang tercatat",
        },
        {
          label: "Dengan penilaian",
          value: assessedCount,
          desc: "Jurnal yang punya nilai siswa",
        },
      ];

  const columnCount = isAdmin ? 7 : 6;

  return (
    <div className="space-y-6">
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

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-2">
              <CardDescription>{card.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {card.value}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{card.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Jurnal terbaru</h2>
          <Button asChild variant="link" size="sm">
            <Link href="/journals">Lihat semua</Link>
          </Button>
        </div>
        <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tanggal</TableHead>
                <TableHead>Jam ke</TableHead>
                <TableHead>Mata Pelajaran</TableHead>
                <TableHead>Kelas</TableHead>
                {isAdmin && <TableHead>Guru</TableHead>}
                <TableHead>Materi</TableHead>
                <TableHead>Penilaian</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={columnCount}
                    className="whitespace-normal p-0"
                  >
                    <Empty className="rounded-md border-0 py-8">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <BookOpen aria-hidden="true" />
                        </EmptyMedia>
                        <EmptyTitle>Belum ada jurnal</EmptyTitle>
                        <EmptyDescription>
                          Buka menu Jurnal Harian, pilih jadwal dan tanggal,
                          lalu isi materi kegiatannya.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  </TableCell>
                </TableRow>
              ) : (
                recent.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatDateID(row.date)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{row.jamKe}</Badge>
                    </TableCell>
                    <TableCell>{row.mapel}</TableCell>
                    <TableCell>{row.classroom}</TableCell>
                    {isAdmin && (
                      <TableCell>
                        {row.teacherName ?? (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    )}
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
                          <p className="text-xs whitespace-nowrap text-muted-foreground">
                            {row.assessmentName ?? "Penilaian"}
                            {row.assessmentWeight != null
                              ? ` (${formatPercent(row.assessmentWeight)})`
                              : ""}
                          </p>
                        </div>
                      ) : (
                        <Badge variant="outline">Tidak</Badge>
                      )}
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
