import Link from "next/link";
import { Plus } from "lucide-react";
import { isUuid } from "@/lib/ids";
import { requireSession } from "@/lib/auth";
import { listActivities, listTeachers } from "@/lib/queries";
import { ActivityFormDialog } from "@/components/activity-form";
import { ActivitiesTable } from "@/components/activities-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type SearchParams = {
  from?: string;
  to?: string;
  teacherId?: string;
  subject?: string;
};

export default async function ActivitiesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const sp = await searchParams;
  const isAdmin = session.role === "admin";

  const teachers = isAdmin ? await listTeachers() : [];
  const from = sp.from || undefined;
  const to = sp.to || undefined;
  const subject = sp.subject?.trim() || undefined;
  const teacherId = isAdmin
    ? isUuid(sp.teacherId)
      ? sp.teacherId
      : undefined
    : session.userId;

  const rows = await listActivities({
    teacherId,
    from,
    to,
    subject,
    limit: 300,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Kegiatan</h1>
          <p className="text-xs text-muted-foreground">
            {isAdmin
              ? "Semua kegiatan mengajar guru."
              : "Riwayat kegiatan mengajar Anda."}
          </p>
        </div>
        <ActivityFormDialog
          trigger={
            <Button>
              <Plus className="size-4" />
              Catat Kegiatan
            </Button>
          }
        />
      </div>

      <form
        action="/activities"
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
            defaultValue={sp.from ?? ""}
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
            defaultValue={sp.to ?? ""}
            className="w-[150px]"
          />
        </div>
        {isAdmin && (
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
        )}
        <div className="space-y-1">
          <Label htmlFor="filter-subject" className="text-xs">
            Mata pelajaran
          </Label>
          <Input
            id="filter-subject"
            name="subject"
            placeholder="Cari mapel"
            defaultValue={sp.subject ?? ""}
            className="w-[150px]"
          />
        </div>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
        <Button asChild variant="ghost">
          <Link href="/activities">Reset</Link>
        </Button>
      </form>

      <ActivitiesTable rows={rows} showTeacher={isAdmin} />
    </div>
  );
}
