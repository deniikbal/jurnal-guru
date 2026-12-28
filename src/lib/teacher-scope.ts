import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { classes, schedules } from "@/lib/db/schema";

/** Mapel yang diajar seorang guru, diambil dari jadwal mengajarnya. */
export async function taughtSubjectIds(teacherId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ id: schedules.mapelId })
    .from(schedules)
    .where(eq(schedules.teacherId, teacherId));
  return rows.map((row) => row.id);
}

/**
 * Kelas yang terkait dengan seorang guru: kelas dari jadwal mengajarnya
 * ditambah kelas tempat ia menjadi wali kelas.
 */
export async function taughtClassroomIds(teacherId: string): Promise<string[]> {
  const [scheduleRows, homeroomRows] = await Promise.all([
    db
      .selectDistinct({ id: schedules.classroomId })
      .from(schedules)
      .where(eq(schedules.teacherId, teacherId)),
    db.select({ id: classes.id }).from(classes).where(eq(classes.teacherId, teacherId)),
  ]);
  return [
    ...new Set([
      ...scheduleRows.map((row) => row.id),
      ...homeroomRows.map((row) => row.id),
    ]),
  ];
}
