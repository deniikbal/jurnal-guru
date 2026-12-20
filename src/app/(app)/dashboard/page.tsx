import Link from "next/link";
import { Plus } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { countTeachers, listActivities, statActivities } from "@/lib/queries";
import { formatDateID, monthStartISO, todayISO } from "@/lib/format";
import { ActivityFormDialog } from "@/components/activity-form";
import { ActivitiesTable } from "@/components/activities-table";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function DashboardPage() {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const today = todayISO();
  const monthStart = monthStartISO(today);
  const base = isAdmin ? {} : { teacherId: session.userId };

  const [monthStats, totalStats, recent, teachers] = await Promise.all([
    statActivities({ ...base, from: monthStart, to: today }),
    statActivities(base),
    listActivities({ ...base, limit: 6 }),
    isAdmin ? countTeachers(true) : Promise.resolve(0),
  ]);

  const cards = isAdmin
    ? [
        { label: "Guru aktif", value: teachers, desc: "Akun guru yang aktif" },
        {
          label: "Kegiatan bulan ini",
          value: monthStats.total,
          desc: `${formatDateID(monthStart)} – ${formatDateID(today)}`,
        },
        {
          label: "Total kegiatan",
          value: totalStats.total,
          desc: `${totalStats.subjects} mata pelajaran`,
        },
      ]
    : [
        {
          label: "Kegiatan bulan ini",
          value: monthStats.total,
          desc: `${formatDateID(monthStart)} – ${formatDateID(today)}`,
        },
        {
          label: "Total kegiatan",
          value: totalStats.total,
          desc: "Seluruh kegiatan yang tercatat",
        },
        {
          label: "Mata pelajaran",
          value: totalStats.subjects,
          desc: "Mapel yang pernah dicatat",
        },
      ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-xs text-muted-foreground">
            Selamat datang, {session.name}.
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

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-2">
              <CardDescription>{card.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{card.value}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{card.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Kegiatan terbaru</h2>
          <Button asChild variant="link" size="sm">
            <Link href="/activities">Lihat semua</Link>
          </Button>
        </div>
        <ActivitiesTable rows={recent} showTeacher={isAdmin} />
      </div>
    </div>
  );
}
