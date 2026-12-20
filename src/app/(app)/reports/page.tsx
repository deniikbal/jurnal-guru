import Link from "next/link";
import {
  Download,
  Users,
} from "lucide-react";
import { isUuid } from "@/lib/ids";
import { requireAdmin } from "@/lib/auth";
import {
  listActivities,
  listTeachers,
  perTeacherSummary,
  statActivities,
} from "@/lib/queries";
import { formatDateID, monthStartISO, todayISO } from "@/lib/format";
import { ActivitiesTable } from "@/components/activities-table";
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
  teacherId?: string;
  subject?: string;
};

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const today = todayISO();
  const from = sp.from || monthStartISO(today);
  const to = sp.to || today;
  const teacherId = isUuid(sp.teacherId) ? sp.teacherId : undefined;
  const subject = sp.subject?.trim() || undefined;

  const [teachers, summaries, rows, stats] = await Promise.all([
    listTeachers(),
    perTeacherSummary({ from, to }),
    listActivities({
      from,
      to,
      teacherId,
      subject,
      limit: 500,
    }),
    statActivities({ from, to, teacherId, subject }),
  ]);

  const activeTeachers = summaries.filter((s) => s.total > 0).length;

  const qs = new URLSearchParams({ from, to });
  if (teacherId) qs.set("teacherId", String(teacherId));
  if (subject) qs.set("subject", subject);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Laporan</h1>
          <p className="text-xs text-muted-foreground">
            Rekap kegiatan mengajar guru per periode.
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={`/api/reports/export?${qs.toString()}`} download>
            <Download className="size-4" />
            Export CSV
          </a>
        </Button>
      </div>

      <form
        action="/reports"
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
        <div className="space-y-1">
          <Label htmlFor="teacherId" className="text-xs">
            Guru
          </Label>
          <Select
            name="teacherId"
            defaultValue={isUuid(sp.teacherId) ? sp.teacherId : "all"}
          >
            <SelectTrigger id="teacherId" className="w-[160px]">
              <SelectValue placeholder="Semua guru" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua guru</SelectItem>
              {teachers.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="subject" className="text-xs">
            Mata pelajaran
          </Label>
          <Input
            id="subject"
            name="subject"
            placeholder="Cari mapel"
            defaultValue={sp.subject ?? ""}
            className="w-[150px]"
          />
        </div>
        <Button type="submit" variant="secondary">
          Tampilkan
        </Button>
        <Button asChild variant="ghost">
          <Link href="/reports">Reset</Link>
        </Button>
      </form>

      <p className="text-xs text-muted-foreground">
        Periode: {formatDateID(from)} – {formatDateID(to)}
      </p>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total kegiatan</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{stats.total}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Sesuai filter periode
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Guru dengan kegiatan</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{activeTeachers}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Dari {summaries.length} guru terdaftar
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Mata pelajaran</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{stats.subjects}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Mapel berbeda yang tercatat
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold">Rekap per guru</h2>
        
          <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Guru</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Jumlah kegiatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
{summaries.length === 0 ? (
<TableRow className="hover:bg-transparent">
  <TableCell colSpan={3} className="whitespace-normal p-0">
    <Empty className="rounded-md border-0 py-8">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Users aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Belum ada guru terdaftar</EmptyTitle>
        <EmptyDescription>Tambahkan akun guru di menu Guru untuk melihat rekap.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  </TableCell>
</TableRow>
) : (
summaries.map((s) => (
                  <TableRow key={s.teacherId}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>
                      <Badge variant={s.isActive ? "secondary" : "outline"}>
                        {s.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">{s.total}</TableCell>
                  </TableRow>
                ))
)}
</TableBody>
            </Table>
          </div>
        
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold">Detail kegiatan</h2>
        <ActivitiesTable rows={rows} showTeacher allowActions={false} />
      </div>
    </div>
  );
}
