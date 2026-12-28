import type { Metadata } from "next";
import { asc, count, eq, inArray, sql } from "drizzle-orm";
import { Calculator, School, User, UserRound, Users } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, students } from "@/lib/db/schema";
import { classNaturalOrder } from "@/lib/class-order";
import { taughtClassroomIds } from "@/lib/teacher-scope";
import { StudentsManager } from "@/components/students-manager";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Siswa",
};

const PAGE_SIZE = 10;

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await requireSession();
  const isAdmin = session.role === "admin";
  const sp = await searchParams;

  const taughtIds = isAdmin
    ? []
    : await taughtClassroomIds(session.userId);
  const scopedStudents = isAdmin
    ? undefined
    : taughtIds.length
      ? inArray(students.classroomId, taughtIds)
      : sql`false`;
  const scopedClasses = isAdmin
    ? undefined
    : taughtIds.length
      ? inArray(classes.id, taughtIds)
      : sql`false`;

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
      .from(students)
      .where(scopedStudents),
    db
      .select()
      .from(classes)
      .where(scopedClasses)
      .orderBy(...classNaturalOrder()),
  ]);
  const totalItems = Number(totalRows[0]?.total ?? 0);
  const maleCount = Number(totalRows[0]?.male ?? 0);
  const femaleCount = Number(totalRows[0]?.female ?? 0);
  const classCount = classRows.length;
  const avgPerClass =
    classCount > 0 ? (totalItems / classCount).toFixed(1) : "-";
  const malePct =
    totalItems > 0 ? `${((maleCount / totalItems) * 100).toFixed(1)}%` : "-";
  const femalePct =
    totalItems > 0 ? `${((femaleCount / totalItems) * 100).toFixed(1)}%` : "-";
  const stats = [
    {
      label: "Total siswa",
      value: String(totalItems),
      hint: isAdmin ? "Seluruh kelas" : "Kelas Anda",
      icon: Users,
    },
    {
      label: "Laki-laki",
      value: String(maleCount),
      hint: `${malePct} dari total`,
      icon: User,
    },
    {
      label: "Perempuan",
      value: String(femaleCount),
      hint: `${femalePct} dari total`,
      icon: UserRound,
    },
    {
      label: "Kelas",
      value: String(classCount),
      hint: isAdmin ? "Kelas terdaftar" : "Kelas diajar",
      icon: School,
    },
    {
      label: "Rata-rata per kelas",
      value: avgPerClass,
      hint: "Siswa per kelas",
      icon: Calculator,
    },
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
    .where(scopedStudents)
    .orderBy(
      ...classNaturalOrder(),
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
          {isAdmin
            ? "Kelola data siswa dan kelasnya."
            : "Daftar siswa dari kelas yang Anda ajarkan."}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card
              key={stat.label}
              className={index === 4 ? "col-span-2 sm:col-span-1" : undefined}
            >
              <CardContent className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {stat.label}
                  </p>
                  <p className="text-2xl leading-none font-semibold tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {stat.hint}
                  </p>
                </div>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          );
        })}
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
        canManage={isAdmin}
      />
    </div>
  );
}
