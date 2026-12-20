"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes } from "@/lib/db/schema";
import { classSchema } from "@/lib/validations";

export type MasterActionState = { ok?: boolean; error?: string } | null;

export async function saveClass(
  _prev: MasterActionState,
  formData: FormData,
): Promise<MasterActionState> {
  await requireAdmin();

  const parsed = classSchema.safeParse({
    classroom: formData.get("classroom"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const classroom = parsed.data.classroom;
  const idRaw = formData.get("id");
  const id = idRaw ? String(idRaw) : null;

  const [existing] = await db
    .select()
    .from(classes)
    .where(eq(classes.classroom, classroom))
    .limit(1);
  if (existing && existing.id !== id) {
    return { error: "Kelas sudah ada." };
  }

  try {
    if (id) {
      await db.update(classes).set({ classroom }).where(eq(classes.id, id));
    } else {
      await db.insert(classes).values({ classroom });
    }
  } catch {
    return { error: "Gagal menyimpan kelas." };
  }

  revalidatePath("/classes");
  revalidatePath("/activities");
  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteClass(
  id: string,
): Promise<{ ok?: boolean; error?: string }> {
  await requireAdmin();
  try {
    await db.delete(classes).where(eq(classes.id, id));
  } catch {
    return { error: "Gagal menghapus kelas." };
  }
  revalidatePath("/classes");
  revalidatePath("/activities");
  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { ok: true };
}
