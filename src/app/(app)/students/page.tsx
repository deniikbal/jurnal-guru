import type { Metadata } from "next";
import { asc, count, eq, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, students } from "@/lib/db/schema";
import { StudentsManager } from "@/components/students-manager";

export const metadata: Metadata = {
  title: "Siswa",
};

const PAGE_SIZE = 10;

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;

  const [totalRows, classRows] = await Promise.all([
    db.select({ value: count() }).from(students),
    db.select().from(classes).orderBy(asc(classes.classroom)),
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
    .orderBy(
      sql`${classes.classroom} is null`,
      sql`regexp_replace(${classes.classroom}, '[0-9]+', '')`,
      sql`coalesce(nullif(regexp_replace(${classes.classroom}, '[^0-9]', '', 'g'), '')::int, 0)`,
      asc(classes.classroom),
      asc(students.name),
      asc(students.nis),
    )
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Siswa</h1>
        <p className="text-xs text-muted-foreground">
          Kelola data siswa dan kelasnya.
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
        totalItems={totalItems}
        page={page}
        totalPages={totalPages}
        pageSize={PAGE_SIZE}
      />
    </div>
  );
}
