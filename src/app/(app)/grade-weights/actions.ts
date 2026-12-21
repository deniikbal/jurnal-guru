"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { gradeWeights, subjects } from "@/lib/db/schema";
import { formatPercent } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { gradeWeightSchema } from "@/lib/validations";

export type GradeWeightActionState = { ok?: boolean; error?: string } | null;

function revalidateWeightPaths() {
  revalidatePath("/grade-weights");
  revalidatePath("/journals");
  revalidatePath("/assessments");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
}

export async function saveGradeWeight(
  _prev: GradeWeightActionState,
  formData: FormData,
): Promise<GradeWeightActionState> {
  await requireAdmin();

  const parsed = gradeWeightSchema.safeParse({
    subjectId: formData.get("subjectId"),
    name: formData.get("name"),
    weight: formData.get("weight"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const subjectId = parsed.data.subjectId;
  const name = parsed.data.name;
  const weight = Math.round(parsed.data.weight * 100) / 100;
  const idRaw = formData.get("id");
  const id = idRaw && isUuid(String(idRaw)) ? String(idRaw) : null;

  const [subject] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.id, subjectId))
    .limit(1);
  if (!subject) {
    return { error: "Mapel tidak ditemukan." };
  }

  const [duplicate] = await db
    .select({ id: gradeWeights.id })
    .from(gradeWeights)
    .where(
      and(
        eq(gradeWeights.subjectId, subjectId),
        sql`lower(${gradeWeights.name}) = lower(${name})`,
      ),
    )
    .limit(1);
  if (duplicate && duplicate.id !== id) {
    return { error: "Nama bobot sudah ada untuk mapel ini." };
  }

  const [sums] = await db
    .select({ total: sql<string>`coalesce(sum(${gradeWeights.weight}), 0)` })
    .from(gradeWeights)
    .where(
      id
        ? and(eq(gradeWeights.subjectId, subjectId), ne(gradeWeights.id, id))
        : eq(gradeWeights.subjectId, subjectId),
    );
  const totalOthers = Number(sums?.total ?? 0);

  if (totalOthers + weight > 100 + 1e-6) {
    const remaining = Math.max(0, Math.round((100 - totalOthers) * 100) / 100);
    return {
      error: `Total bobot mapel ini tidak boleh melebihi 100%. Sisa bobot ${formatPercent(remaining)}.`,
    };
  }

  try {
    if (id) {
      await db
        .update(gradeWeights)
        .set({ subjectId, name, weight, updatedAt: new Date() })
        .where(eq(gradeWeights.id, id));
    } else {
      await db.insert(gradeWeights).values({ subjectId, name, weight });
    }
  } catch {
    return { error: "Gagal menyimpan bobot nilai." };
  }

  revalidateWeightPaths();
  return { ok: true };
}

export async function deleteGradeWeight(
  id: string,
): Promise<{ ok?: boolean; error?: string }> {
  await requireAdmin();
  if (!isUuid(id)) return { error: "Data tidak valid." };
  try {
    await db.delete(gradeWeights).where(eq(gradeWeights.id, id));
  } catch {
    return { error: "Gagal menghapus bobot nilai." };
  }
  revalidateWeightPaths();
  return { ok: true };
}
