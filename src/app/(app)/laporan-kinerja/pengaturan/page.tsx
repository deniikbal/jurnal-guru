import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";

import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { subjects } from "@/lib/db/schema";
import { KINERJA_TINGKAT, getKinerjaSettings, normalizeTingkat } from "@/lib/kinerja-report";
import { KinerjaSettingsForm } from "@/components/kinerja-settings-form";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Pengaturan Laporan Kinerja",
};

export default async function KinerjaPengaturanPage() {
  const session = await requireSession();
  const subjectRows = await db
    .select({ id: subjects.id, mapel: subjects.mapel })
    .from(subjects)
    .orderBy(asc(subjects.mapel));
  const settings = await getKinerjaSettings(session.userId);

  const values = {
    teacherName: settings?.teacherName ?? session.name,
    teacherNip: settings?.teacherNip ?? "",
    schoolName: settings?.schoolName ?? "SMAN 1 Bantarujeg",
    principalName: settings?.principalName ?? "",
    principalNip: settings?.principalNip ?? "",
    mapelId: settings?.mapelId ?? subjectRows[0]?.id ?? "",
    tingkat: normalizeTingkat(settings?.tingkat),
    indikator: settings?.indikator ?? "",
    targetSiswa: settings?.targetSiswa ?? 400,
    targetKualitas: settings?.targetKualitas ?? 100,
    targetBulan: settings?.targetBulan ?? 12,
    periodStartMonth: settings?.periodStartMonth ?? 7,
    tempat: settings?.tempat ?? "Bantarujeg",
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Pengaturan Laporan Kinerja</h1>
          <p className="text-xs text-muted-foreground">
            Isi sekali; dipakai untuk semua laporan kinerja bulanan Anda.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/laporan-kinerja">
            <ArrowLeft aria-hidden="true" />
            Kembali
          </Link>
        </Button>
      </div>

      <KinerjaSettingsForm
        values={values}
        mapelOptions={subjectRows.map((s) => ({ id: s.id, label: s.mapel }))}
        tingkatOptions={KINERJA_TINGKAT}
      />
    </div>
  );
}
