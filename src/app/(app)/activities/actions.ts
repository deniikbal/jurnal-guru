"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { activities } from "@/lib/db/schema";
import { activityInputSchema } from "@/lib/validations";

export type ActivityActionState = { ok?: boolean; error?: string } | null;

function revalidateAll() {
  revalidatePath("/dashboard");
  revalidatePath("/activities");
  revalidatePath("/reports");
}

export async function saveActivity(
  _prev: ActivityActionState,
  formData: FormData,
): Promise<ActivityActionState> {
  const session = await requireSession();

  const parsed = activityInputSchema.safeParse({
    date: formData.get("date"),
    time: formData.get("time"),
    subject: formData.get("subject"),
    className: formData.get("className"),
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const data = {
    date: parsed.data.date,
    time: parsed.data.time,
    subject: parsed.data.subject,
    className: parsed.data.className,
    notes: parsed.data.notes ? parsed.data.notes : null,
  };

  const idRaw = formData.get("id");
  if (idRaw) {
    const id = Number(idRaw);
    const [existing] = await db
      .select()
      .from(activities)
      .where(eq(activities.id, id))
      .limit(1);
    if (!existing) return { error: "Kegiatan tidak ditemukan." };
    if (existing.teacherId !== session.userId && session.role !== "admin") {
      return { error: "Anda tidak memiliki akses ke kegiatan ini." };
    }
    await db
      .update(activities)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(activities.id, id));
  } else {
    await db.insert(activities).values({ ...data, teacherId: session.userId });
  }

  revalidateAll();
  return { ok: true };
}

export async function deleteActivity(
  id: number,
): Promise<{ ok?: boolean; error?: string }> {
  const session = await requireSession();
  const [existing] = await db
    .select()
    .from(activities)
    .where(eq(activities.id, id))
    .limit(1);
  if (!existing) return { error: "Kegiatan tidak ditemukan." };
  if (existing.teacherId !== session.userId && session.role !== "admin") {
    return { error: "Anda tidak memiliki akses ke kegiatan ini." };
  }

  await db.delete(activities).where(eq(activities.id, id));
  revalidateAll();
  return { ok: true };
}
