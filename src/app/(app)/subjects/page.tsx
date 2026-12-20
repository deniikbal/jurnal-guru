import { asc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { subjects } from "@/lib/db/schema";
import { deleteSubject, saveSubject } from "./actions";
import { SimpleListManager } from "@/components/simple-list-manager";

export default async function SubjectsPage() {
  await requireAdmin();
  const rows = await db.select().from(subjects).orderBy(asc(subjects.mapel));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Mapel</h1>
        <p className="text-xs text-muted-foreground">
          Kelola data mata pelajaran.
        </p>
      </div>
      <SimpleListManager
        items={rows.map((row) => ({ id: row.id, value: row.mapel }))}
        itemLabel="Mapel"
        columnLabel="Mata Pelajaran"
        fieldName="mapel"
        fieldLabel="Nama Mata Pelajaran"
        placeholder="Contoh: Matematika"
        addLabel="Tambah Mapel"
        saveAction={saveSubject}
        deleteAction={deleteSubject}
      />
    </div>
  );
}
