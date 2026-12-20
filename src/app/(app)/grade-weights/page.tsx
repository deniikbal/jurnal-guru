import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { School } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { gradeWeights, subjects } from "@/lib/db/schema";
import { GradeWeightsManager } from "@/components/grade-weights-manager";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
          Kelola jenis penilaian dan bobotnya per mata pelajaran. Total bobot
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
          <form
            action="/grade-weights"
            method="get"
            className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3"
          >
            <div className="space-y-1">
              <Label htmlFor="filter-subject" className="text-xs">
                Mapel
              </Label>
              <Select name="subjectId" defaultValue={selected.id}>
                <SelectTrigger id="filter-subject" className="w-[220px]">
                  <SelectValue placeholder="Pilih mapel" />
                </SelectTrigger>
                <SelectContent>
                  {subjectRows.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.mapel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" variant="secondary">
              Tampilkan
            </Button>
          </form>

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
