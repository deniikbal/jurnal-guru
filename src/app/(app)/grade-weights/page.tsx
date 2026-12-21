import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { School } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { gradeWeights, subjects } from "@/lib/db/schema";
import { GradeWeightsFilter } from "@/components/grade-weights-filter";
import { GradeWeightsManager } from "@/components/grade-weights-manager";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

type SearchParams = {
  subjectId?: string;
};

export default async function GradeWeightsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdmin();
  const sp = await searchParams;

  const subjectRows = await db
    .select({ id: subjects.id, mapel: subjects.mapel })
    .from(subjects)
    .orderBy(asc(subjects.mapel));

  const selected =
    subjectRows.find((s) => s.id === sp.subjectId) ?? subjectRows[0] ?? null;

  const rows = selected
    ? await db
        .select()
        .from(gradeWeights)
        .where(eq(gradeWeights.subjectId, selected.id))
        .orderBy(asc(gradeWeights.createdAt), asc(gradeWeights.name))
    : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Bobot Nilai</h1>
        <p className="text-xs text-muted-foreground">
          Kelola kelompok bobot nilai per mata pelajaran. Contoh: Quiz 20%.
          Total bobot
          tiap mapel maksimal 100%.
        </p>
      </div>

      {!selected ? (
        <div className="rounded-md border border-foreground/30 bg-card">
          <Empty className="rounded-md border-0 py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <School aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Belum ada mapel</EmptyTitle>
              <EmptyDescription>
                Tambahkan mapel terlebih dahulu di menu{" "}
                <Link href="/subjects" className="font-medium">
                  Mapel
                </Link>
                , lalu kembali ke halaman ini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      ) : (
        <>
          <GradeWeightsFilter
            subjects={subjectRows}
            selectedSubjectId={selected.id}
          />

          <GradeWeightsManager
            items={rows.map((row) => ({
              id: row.id,
              subjectId: row.subjectId,
              name: row.name,
              weight: row.weight,
            }))}
            subjects={subjectRows}
            selectedSubjectId={selected.id}
            subjectName={selected.mapel}
          />
        </>
      )}
    </div>
  );
}
