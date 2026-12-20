import { requireAdmin } from "@/lib/auth";
import { listTeachers } from "@/lib/queries";
import { TeachersManager } from "@/components/teachers-manager";

export default async function TeachersPage() {
  await requireAdmin();
  const teachers = await listTeachers();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Guru</h1>
        <p className="text-sm text-muted-foreground">
          Kelola akun guru yang dapat mencatat kegiatan.
        </p>
      </div>
      <TeachersManager
        teachers={teachers.map((t) => ({
          id: t.id,
          name: t.name,
          email: t.email,
          isActive: t.isActive,
        }))}
      />
    </div>
  );
}
