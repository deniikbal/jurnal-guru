import type { Metadata } from "next";
import { asc, count, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, students, users } from "@/lib/db/schema";
import { listTeachers } from "@/lib/queries";
import { deleteClass, saveClass } from "./actions";
import { ClassImportDialog } from "@/components/class-import-dialog";
import { ClassesManager } from "@/components/classes-manager";

export const metadata: Metadata = {
  title: "Kelas",
};

export default async function ClassesPage() {
  await requireAdmin();
  const [rows, teachers, studentRows] = await Promise.all([
    db
      .select({
        id: classes.id,
        classroom: classes.classroom,
        teacherId: classes.teacherId,
        teacherName: users.name,
        studentCount: count(students.id),
      })
      .from(classes)
      .leftJoin(users, eq(classes.teacherId, users.id))
      .leftJoin(students, eq(students.classroomId, classes.id))
      .groupBy(classes.id, classes.classroom, classes.teacherId, users.name)
      .orderBy(asc(classes.classroom)),
    listTeachers(),
    db
      .select({
        id: students.id,
        name: students.name,
        nis: students.nis,
        classroomId: students.classroomId,
      })
      .from(students)
      .orderBy(asc(students.name)),
  ]);

  const items = rows.map((row) => ({
    id: row.id,
    classroom: row.classroom,
    teacherId: row.teacherId ?? "",
    teacherName: row.teacherName ?? null,
    students: studentRows
      .filter((s) => s.classroomId === row.id)
      .map((s) => ({ id: s.id, name: s.name, nis: s.nis })),
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Kelas</h1>
        <p className="text-xs text-muted-foreground">
          Kelola data kelas, wali kelas, dan daftar siswa.
        </p>
      </div>
      <ClassesManager
        items={items}
        teachers={teachers.map((t) => ({
          id: t.id,
          name: t.name,
          isActive: t.isActive,
        }))}
        saveAction={saveClass}
        deleteAction={deleteClass}
        extraActions={<ClassImportDialog />}
      />
    </div>
  );
}
