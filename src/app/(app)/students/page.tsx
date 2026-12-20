import { asc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { students } from "@/lib/db/schema";
import { StudentsManager } from "@/components/students-manager";

export default async function StudentsPage() {
  await requireAdmin();
  const rows = await db.select().from(students).orderBy(asc(students.name));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Student</h1>
        <p className="text-sm text-muted-foreground">
          Kelola data student.
        </p>
      </div>
      <StudentsManager
        students={rows.map((row) => ({
          id: row.id,
          name: row.name,
          gender: row.gender,
          nis: row.nis,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        }))}
      />
    </div>
  );
}
