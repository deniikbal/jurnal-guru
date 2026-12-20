"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { resetPasswordSchema, teacherSchema } from "@/lib/validations";

export type TeacherActionState = { ok?: boolean; error?: string } | null;

export async function createTeacher(
  _prev: TeacherActionState,
  formData: FormData,
): Promise<TeacherActionState> {
  await requireAdmin();

  const parsed = teacherSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const email = parsed.data.email.toLowerCase();
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing) return { error: "Email sudah terdaftar." };

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  await db.insert(users).values({
    name: parsed.data.name,
    email,
    passwordHash,
    role: "guru",
  });

  revalidatePath("/teachers");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function resetTeacherPassword(
  _prev: TeacherActionState,
  formData: FormData,
): Promise<TeacherActionState> {
  await requireAdmin();

  const parsed = resetPasswordSchema.safeParse({
    id: formData.get("id"),
    newPassword: formData.get("newPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const [teacher] = await db
    .select()
    .from(users)
    .where(eq(users.id, parsed.data.id))
    .limit(1);
  if (!teacher || teacher.role !== "guru") {
    return { error: "Akun guru tidak ditemukan." };
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await db
    .update(users)
    .set({ passwordHash })
    .where(eq(users.id, teacher.id));

  return { ok: true };
}

export async function toggleTeacherActive(
  id: string,
): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requireAdmin();
  if (id === admin.userId) {
    return { error: "Tidak dapat menonaktifkan akun sendiri." };
  }

  const [teacher] = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  if (!teacher || teacher.role !== "guru") {
    return { error: "Akun guru tidak ditemukan." };
  }

  await db
    .update(users)
    .set({ isActive: !teacher.isActive })
    .where(eq(users.id, teacher.id));

  revalidatePath("/teachers");
  revalidatePath("/dashboard");
  return { ok: true };
}
