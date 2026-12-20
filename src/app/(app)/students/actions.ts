"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, students } from "@/lib/db/schema";
import { studentSchema } from "@/lib/validations";

export type StudentActionState = { ok?: boolean; error?: string } | null;

export async function saveStudent(
  _prev: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  await requireAdmin();

  const parsed = studentSchema.safeParse({
    name: formData.get("name"),
    gender: formData.get("gender"),
    nis: formData.get("nis"),
    classroomId: formData.get("classroomId"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const { name, gender, nis, classroomId } = parsed.data;
  const idRaw = formData.get("id");
  const id = idRaw ? String(idRaw) : null;

  const [classroom] = await db
    .select()
    .from(classes)
    .where(eq(classes.id, classroomId))
    .limit(1);
  if (!classroom) {
    return { error: "Kelas tidak ditemukan." };
  }

  const [existing] = await db
    .select()
    .from(students)
    .where(eq(students.nis, nis))
    .limit(1);
  if (existing && existing.id !== id) {
    return { error: "NIS sudah terdaftar." };
  }

  try {
    if (id) {
      await db
        .update(students)
        .set({ name, gender, nis, classroomId, updatedAt: new Date() })
        .where(eq(students.id, id));
    } else {
      await db.insert(students).values({ name, gender, nis, classroomId });
    }
  } catch {
    return { error: "Gagal menyimpan data student." };
  }

  revalidatePath("/students");
  return { ok: true };
}

export async function deleteStudent(
  id: string,
): Promise<{ ok?: boolean; error?: string }> {
  await requireAdmin();
  try {
    await db.delete(students).where(eq(students.id, id));
  } catch {
    return { error: "Gagal menghapus data student." };
  }
  revalidatePath("/students");
  return { ok: true };
}
