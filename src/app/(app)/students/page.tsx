import type { Metadata } from "next";
import { asc, count, eq, sql } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, students } from "@/lib/db/schema";
import { StudentsManager } from "@/components/students-manager";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
    db
      .select({
        total: count(),
        male: sql<number>`count(*) filter (where ${students.gender} = 'L')`.mapWith(
          Number,
        ),
        female: sql<number>`count(*) filter (where ${students.gender} = 'P')`.mapWith(
          Number,
        ),
      })
      .from(students),
    db.select().from(classes).orderBy(asc(classes.classroom)),
  ]);
  const totalItems = Number(totalRows[0]?.total ?? 0);
  const maleCount = Number(totalRows[0]?.male ?? 0);
  const femaleCount = Number(totalRows[0]?.female ?? 0);
  const classCount = classRows.length;
  const avgPerClass =
    classCount > 0 ? (totalItems / classCount).toFixed(1) : "-";
  const stats = [
    { label: "Total siswa", value: String(totalItems) },
    { label: "Laki-laki", value: String(maleCount) },
    { label: "Perempuan", value: String(femaleCount) },
    { label: "Kelas", value: String(classCount) },
    { label: "Rata-rata per kelas", value: avgPerClass },
  ];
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
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat, index) => (
          <Card
            key={stat.label}
            className={index === 4 ? "col-span-2 sm:col-span-1" : undefined}
          >
            <CardHeader className="pb-2">
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {stat.value}
              </CardTitle>
            </CardHeader>
            <CardContent />
          </Card>
        ))}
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
