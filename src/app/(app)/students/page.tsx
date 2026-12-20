import { asc, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, students } from "@/lib/db/schema";
import { StudentsManager } from "@/components/students-manager";

export default async function StudentsPage() {
  await requireAdmin();

  const [rows, classRows] = await Promise.all([
    db
      .select({
        id: students.id,
        name: students.name,
        gender: students.gender,
        nis: students.nis,
        classroomId: students.classroomId,
        classroomName: classes.classroom,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
      })
      .from(students)
      .leftJoin(classes, eq(students.classroomId, classes.id))
      .orderBy(asc(students.name)),
    db.select().from(classes).orderBy(asc(classes.classroom)),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Student</h1>
        <p className="text-xs text-muted-foreground">
          Kelola data student dan kelasnya.
        </p>
      </div>
      <StudentsManager
        students={rows.map((row) => ({
          id: row.id,
          name: row.name,
          gender: row.gender,
          nis: row.nis,
          classroomId: row.classroomId,
          classroomName: row.classroomName,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        }))}
        classes={classRows.map((c) => ({ id: c.id, classroom: c.classroom }))}
      />
    </div>
  );
}
