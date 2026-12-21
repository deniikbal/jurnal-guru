import type { Metadata } from "next";
import { asc, count, eq, inArray } from "drizzle-orm";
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

const PAGE_SIZE = 10;

export default async function ClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;

  const [totalRows, teachers] = await Promise.all([
    db.select({ value: count() }).from(classes),
    listTeachers(),
  ]);
  const totalItems = Number(totalRows[0]?.value ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const parsedPage = Number.parseInt(String(sp.page ?? ""), 10);
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.min(parsedPage, totalPages)
      : 1;

  const rows = await db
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
    .orderBy(asc(classes.classroom))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  const pageClassIds = rows.map((row) => row.id);
  const studentRows =
    pageClassIds.length > 0
      ? await db
          .select({
            id: students.id,
            name: students.name,
            nis: students.nis,
            classroomId: students.classroomId,
          })
          .from(students)
          .where(inArray(students.classroomId, pageClassIds))
          .orderBy(asc(students.name))
      : [];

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
        totalItems={totalItems}
        page={page}
        totalPages={totalPages}
        pageSize={PAGE_SIZE}
        saveAction={saveClass}
        deleteAction={deleteClass}
        extraActions={<ClassImportDialog />}
      />
    </div>
  );
}
