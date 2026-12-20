"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { attendances, schedules, students } from "@/lib/db/schema";
import {
  attendanceSessionSchema,
  attendanceStatusSchema,
} from "@/lib/validations";

export async function saveAttendance(formData: FormData): Promise<void> {
  const session = await requireSession();

  const parsed = attendanceSessionSchema.safeParse({
    scheduleId: formData.get("scheduleId"),
    date: formData.get("date"),
  });
  if (!parsed.success) redirect("/attendance");
  const { scheduleId, date } = parsed.data;

  const [schedule] = await db
    .select()
    .from(schedules)
    .where(eq(schedules.id, scheduleId))
    .limit(1);
  if (!schedule) redirect("/attendance");

  if (session.role !== "admin" && schedule.teacherId !== session.userId) {
    redirect("/attendance");
  }

  const classStudents = await db
    .select()
    .from(students)
    .where(eq(students.classroomId, schedule.classroomId));

  const rows = [];
  for (const student of classStudents) {
    const statusParsed = attendanceStatusSchema.safeParse(
      String(formData.get(`status_${student.id}`) ?? "Hadir"),
    );
    if (!statusParsed.success) continue;
    const notesRaw = String(formData.get(`notes_${student.id}`) ?? "")
      .trim()
      .slice(0, 300);
    rows.push({
      scheduleId,
      studentId: student.id,
      date,
      status: statusParsed.data,
      notes: notesRaw ? notesRaw : null,
      recordedBy: session.userId,
    });
  }

  if (rows.length === 0) {
    redirect(`/attendance/record?scheduleId=${scheduleId}&date=${date}`);
  }

  await db
    .insert(attendances)
    .values(rows)
    .onConflictDoUpdate({
      target: [
        attendances.scheduleId,
        attendances.studentId,
        attendances.date,
      ],
      set: {
        status: sql`excluded.status`,
        notes: sql`excluded.notes`,
        recordedBy: sql`excluded.recorded_by`,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/attendance");
  redirect(`/attendance?from=${date}&to=${date}`);
}
