import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes } from "@/lib/db/schema";
import { deleteClass, saveClass } from "./actions";
import { ClassImportDialog } from "@/components/class-import-dialog";
import { SimpleListManager } from "@/components/simple-list-manager";

export const metadata: Metadata = {
  title: "Kelas",
};

export default async function ClassesPage() {
  await requireAdmin();
  const rows = await db.select().from(classes).orderBy(asc(classes.classroom));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Kelas</h1>
        <p className="text-xs text-muted-foreground">
          Kelola data kelas.
        </p>
      </div>
      <SimpleListManager
        items={rows.map((row) => ({ id: row.id, value: row.classroom }))}
        itemLabel="Kelas"
        columnLabel="Kelas"
        fieldName="classroom"
        fieldLabel="Nama Kelas"
        placeholder="Contoh: VII A"
        addLabel="Tambah Kelas"
        saveAction={saveClass}
        deleteAction={deleteClass}
        extraActions={<ClassImportDialog />}
      />
    </div>
  );
}
