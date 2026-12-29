import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { Settings2 } from "lucide-react";

import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { subjects } from "@/lib/db/schema";
import {
  KINERJA_TINGKAT,
  getKinerjaReportData,
  getKinerjaSettings,
  normalizeTingkat,
} from "@/lib/kinerja-report";
import { normalizeMonth } from "@/lib/monthly-report";
import { KinerjaFilters } from "@/components/kinerja-filters";
import { KinerjaPreview } from "@/components/kinerja-preview";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Laporan Kinerja",
};

type SearchParams = {
  month?: string;
  mapelId?: string;
  tingkat?: string;
};

export default async function LaporanKinerjaPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const session = await requireSession();
  const sp = await searchParams;
  const month = normalizeMonth(sp.month);

  const subjectRows = await db
    .select({ id: subjects.id, mapel: subjects.mapel })
    .from(subjects)
    .orderBy(asc(subjects.mapel));
  const mapelOptions = subjectRows.map((s) => ({ id: s.id, label: s.mapel }));

  const settings = await getKinerjaSettings(session.userId);
  const mapelId =
    sp.mapelId && subjectRows.some((s) => s.id === sp.mapelId)
      ? sp.mapelId
      : settings?.mapelId && subjectRows.some((s) => s.id === settings.mapelId)
        ? settings.mapelId
        : (subjectRows[0]?.id ?? "");
  const tingkat = normalizeTingkat(sp.tingkat ?? settings?.tingkat);

  const data = await getKinerjaReportData({
    userId: session.userId,
    userName: session.name,
    month,
    mapelId,
    tingkat,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Laporan Kinerja</h1>
          <p className="text-xs text-muted-foreground">
            Laporan kinerja bulanan format Word (.docx) sesuai template sekolah.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/laporan-kinerja/pengaturan">
            <Settings2 aria-hidden="true" />
            Pengaturan
          </Link>
        </Button>
      </div>

      <KinerjaFilters
        month={month}
        mapelId={mapelId}
        tingkat={tingkat}
        mapelOptions={mapelOptions}
        tingkatOptions={KINERJA_TINGKAT}
      />

      {data.missing.length > 0 ? (
        <div className="rounded-md border border-amber-700/30 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Data belum lengkap: {data.missing.join(", ")}. Lengkapi di halaman{" "}
          <Link
            href="/laporan-kinerja/pengaturan"
            className="font-medium underline underline-offset-2"
          >
            Pengaturan
          </Link>
          .
        </div>
      ) : null}

      <KinerjaPreview data={data} />
    </div>
  );
}
