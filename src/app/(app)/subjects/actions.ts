"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { subjects } from "@/lib/db/schema";
import { subjectSchema } from "@/lib/validations";

export type SubjectActionState = { ok?: boolean; error?: string } | null;

export async function saveSubject(
  _prev: SubjectActionState,
  formData: FormData,
): Promise<SubjectActionState> {
  await requireAdmin();

  const parsed = subjectSchema.safeParse({ mapel: formData.get("mapel") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const mapel = parsed.data.mapel;
  const idRaw = formData.get("id");
  const id = idRaw ? String(idRaw) : null;

  const [existing] = await db
    .select()
    .from(subjects)
    .where(eq(subjects.mapel, mapel))
    .limit(1);
  if (existing && existing.id !== id) {
    return { error: "Mata pelajaran sudah ada." };
  }

  try {
    if (id) {
      await db.update(subjects).set({ mapel }).where(eq(subjects.id, id));
    } else {
      await db.insert(subjects).values({ mapel });
    }
  } catch {
    return { error: "Gagal menyimpan mata pelajaran." };
  }

  revalidatePath("/subjects");
  revalidatePath("/activities");
  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteSubject(
  id: string,
): Promise<{ ok?: boolean; error?: string }> {
  await requireAdmin();
  try {
    await db.delete(subjects).where(eq(subjects.id, id));
  } catch {
    return { error: "Gagal menghapus mata pelajaran." };
  }
  revalidatePath("/subjects");
  revalidatePath("/activities");
  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { ok: true };
}
