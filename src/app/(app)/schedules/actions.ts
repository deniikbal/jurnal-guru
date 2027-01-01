"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, schedules, subjects, users } from "@/lib/db/schema";
import { scheduleSchema } from "@/lib/validations";

export type ScheduleActionState = { ok?: boolean; error?: string } | null;

export async function saveSchedule(
  _prev: ScheduleActionState,
  formData: FormData,
): Promise<ScheduleActionState> {
  const session = await requireSession();
  const isAdmin = session.role === "admin";

  const parsed = scheduleSchema.safeParse({
    hari: formData.get("hari"),
    jamKe: formData.get("jamKe"),
    jamMulai: formData.get("jamMulai"),
    jamSelesai: formData.get("jamSelesai"),
    mapelId: formData.get("mapelId"),
    classroomId: formData.get("classroomId"),
    teacherId: formData.get("teacherId") ?? "none",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const { hari, jamKe, jamMulai, jamSelesai, mapelId, classroomId } =
    parsed.data;
  // Guru selalu tercatat sebagai pengajar jadwal yang ia buat.
  const teacherId = isAdmin
    ? parsed.data.teacherId && parsed.data.teacherId !== "none"
      ? parsed.data.teacherId
      : null
    : session.userId;
  const idRaw = formData.get("id");
  const id = idRaw ? String(idRaw) : null;

  if (id && !isAdmin) {
    const [existing] = await db
      .select({ teacherId: schedules.teacherId })
      .from(schedules)
      .where(eq(schedules.id, id))
      .limit(1);
    if (!existing || existing.teacherId !== session.userId) {
      return { error: "Anda hanya dapat mengubah jadwal sendiri." };
    }
  }

  const [mapel] = await db
    .select()
    .from(subjects)
    .where(eq(subjects.id, mapelId))
    .limit(1);
  if (!mapel) return { error: "Mata pelajaran tidak ditemukan." };

  const [kelas] = await db
    .select()
    .from(classes)
    .where(eq(classes.id, classroomId))
    .limit(1);
  if (!kelas) return { error: "Kelas tidak ditemukan." };

  if (teacherId) {
    const [guru] = await db
      .select()
      .from(users)
      .where(eq(users.id, teacherId))
      .limit(1);
    if (!guru || guru.role !== "guru") {
      return { error: "Akun guru tidak ditemukan." };
    }
  }

  const [bentrokKelas] = await db
    .select()
    .from(schedules)
    .where(
      and(
        eq(schedules.hari, hari),
        eq(schedules.jamKe, jamKe),
        eq(schedules.classroomId, classroomId),
      ),
    )
    .limit(1);
  if (bentrokKelas && bentrokKelas.id !== id) {
    return {
      error: `${kelas.classroom} sudah punya jadwal di ${hari} jam ke-${jamKe}.`,
    };
  }

  if (teacherId) {
    const [bentrokGuru] = await db
      .select()
      .from(schedules)
      .where(
        and(
          eq(schedules.hari, hari),
          eq(schedules.jamKe, jamKe),
          eq(schedules.teacherId, teacherId),
        ),
      )
      .limit(1);
    if (bentrokGuru && bentrokGuru.id !== id) {
      return { error: "Guru sudah mengajar di waktu tersebut." };
    }
  }

  const data = {
    hari,
    jamKe,
    jamMulai,
    jamSelesai,
    mapelId,
    classroomId,
    teacherId,
  };

  try {
    if (id) {
      await db
        .update(schedules)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(schedules.id, id));
    } else {
      await db.insert(schedules).values(data);
    }
  } catch {
    return { error: "Gagal menyimpan jadwal." };
  }

  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteSchedule(
  id: string,
): Promise<{ ok?: boolean; error?: string }> {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  try {
    const deleted = await db
      .delete(schedules)
      .where(
        isAdmin
          ? eq(schedules.id, id)
          : and(eq(schedules.id, id), eq(schedules.teacherId, session.userId)),
      )
      .returning({ id: schedules.id });
    if (deleted.length === 0) {
      return { error: "Jadwal tidak ditemukan atau bukan milik Anda." };
    }
  } catch {
    return { error: "Gagal menghapus jadwal." };
  }
  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { ok: true };
}
