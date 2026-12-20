import { asc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { gradeWeights } from "@/lib/db/schema";
import { GradeWeightsManager } from "@/components/grade-weights-manager";

export default async function GradeWeightsPage() {
  await requireAdmin();
  const rows = await db
    .select()
    .from(gradeWeights)
    .orderBy(asc(gradeWeights.createdAt), asc(gradeWeights.name));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Bobot Nilai</h1>
        <p className="text-xs text-muted-foreground">
          Kelola jenis penilaian dan bobotnya dalam persen. Total seluruh bobot
          maksimal 100%.
        </p>
      </div>
      <GradeWeightsManager
        items={rows.map((row) => ({
          id: row.id,
          name: row.name,
          weight: row.weight,
        }))}
      />
    </div>
  );
}
