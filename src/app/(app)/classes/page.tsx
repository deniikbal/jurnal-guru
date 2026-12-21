import type { Metadata } from "next";
import { asc, count, eq, inArray } from "drizzle-orm";
import {
  Calculator,
  GraduationCap,
  School,
  Users,
  UsersRound,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, students, users } from "@/lib/db/schema";
import { listTeachers } from "@/lib/queries";
import { classNaturalOrder } from "@/lib/class-order";
import { deleteClass, saveClass } from "./actions";
import { ClassImportDialog } from "@/components/class-import-dialog";
import { ClassesManager } from "@/components/classes-manager";
import { Card, CardContent } from "@/components/ui/card";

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

  const [teachers, allClassRows] = await Promise.all([
    listTeachers(),
    db
      .select({
        id: classes.id,
        classroom: classes.classroom,
        teacherId: classes.teacherId,
        studentCount: count(students.id),
      })
      .from(classes)
      .leftJoin(students, eq(students.classroomId, classes.id))
      .groupBy(classes.id, classes.classroom, classes.teacherId)
      .orderBy(...classNaturalOrder()),
  ]);

  const totalItems = allClassRows.length;
  const totalStudents = allClassRows.reduce(
    (acc, row) => acc + Number(row.studentCount),
    0,
  );
  const withTeacher = allClassRows.filter((row) => row.teacherId).length;
  const teacherPct =
    totalItems > 0 ? `${((withTeacher / totalItems) * 100).toFixed(1)}%` : "-";
  const avgPerClass =
    totalItems > 0 ? (totalStudents / totalItems).toFixed(1) : "-";
  const maxStudents = allClassRows.reduce(
    (max, row) => Math.max(max, Number(row.studentCount)),
    0,
  );
  const largestClassrooms = allClassRows
    .filter((row) => Number(row.studentCount) === maxStudents)
    .map((row) => row.classroom)
    .sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
  const largestHint =
    maxStudents === 0
      ? "Belum ada siswa"
      : largestClassrooms.slice(0, 3).join(", ") +
        (largestClassrooms.length > 3
          ? ` +${largestClassrooms.length - 3}`
          : "");
  const stats = [
    {
      label: "Total kelas",
      value: String(totalItems),
      hint: "Kelas terdaftar",
      icon: School,
    },
    {
      label: "Total siswa",
      value: String(totalStudents),
      hint: "Seluruh kelas",
      icon: Users,
    },
    {
      label: "Wali kelas terisi",
      value: String(withTeacher),
      hint: `${teacherPct} dari total`,
      icon: GraduationCap,
    },
    {
      label: "Rata-rata per kelas",
      value: avgPerClass,
      hint: "Siswa per kelas",
      icon: Calculator,
    },
    {
      label: "Kelas terbesar",
      value: maxStudents > 0 ? String(maxStudents) : "-",
      hint: largestHint,
      icon: UsersRound,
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
    .orderBy(...classNaturalOrder())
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
