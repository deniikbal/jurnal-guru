"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { classes, users } from "@/lib/db/schema";
import { isUuid } from "@/lib/ids";
import { classSchema } from "@/lib/validations";

export type MasterActionState = { ok?: boolean; error?: string } | null;

export async function saveClass(
  _prev: MasterActionState,
  formData: FormData,
): Promise<MasterActionState> {
  await requireAdmin();

  const parsed = classSchema.safeParse({
    classroom: formData.get("classroom"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
  }

  const classroom = parsed.data.classroom;
  const idRaw = formData.get("id");
  const id = idRaw ? String(idRaw) : null;
  const teacherRaw = String(formData.get("teacherId") ?? "").trim();
  const teacherId =
    teacherRaw && teacherRaw !== "none" ? teacherRaw : null;
  if (teacherId) {
    if (!isUuid(teacherId)) {
      return { error: "Wali kelas tidak valid." };
    }
    const [teacher] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, teacherId), eq(users.role, "guru")))
      .limit(1);
    if (!teacher) {
      return { error: "Wali kelas tidak ditemukan." };
    }
  }

  const [existing] = await db
    .select()
    .from(classes)
    .where(eq(classes.classroom, classroom))
    .limit(1);
  if (existing && existing.id !== id) {
    return { error: "Kelas sudah ada." };
  }

  try {
    if (id) {
      await db
        .update(classes)
        .set({ classroom, teacherId })
        .where(eq(classes.id, id));
    } else {
      await db.insert(classes).values({ classroom, teacherId });
    }
  } catch {
    return { error: "Gagal menyimpan kelas." };
  }

  revalidatePath("/classes");
  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { ok: true };
}

export type ClassImportResult =
  | {
      ok: true;
      imported: number;
      skippedExisting: number;
      skippedDuplicate: number;
      invalid: { row: number; value: string; reason: string }[];
    }
  | { error: string };

const CLASS_IMPORT_HEADERS = new Set([
  "nama kelas",
  "kelas",
  "nama",
  "name",
  "class",
]);

export async function importClasses(
  formData: FormData,
): Promise<ClassImportResult> {
  await requireAdmin();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Pilih file Excel terlebih dahulu." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { error: "Ukuran file terlalu besar (maksimal 2 MB)." };
  }
  const filename = file.name.toLowerCase();
  if (!filename.endsWith(".xlsx") && !filename.endsWith(".xls")) {
    return { error: "Format file harus Excel (.xlsx atau .xls)." };
  }

  let rows: unknown[][];
  try {
    const XLSX = await import("xlsx");
    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return { error: "File Excel tidak memiliki lembar kerja." };
    }
    rows = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets[sheetName],
      { header: 1, blankrows: false, defval: "" },
    );
  } catch {
    return {
      error: "Gagal membaca file Excel. Pastikan file tidak rusak.",
    };
  }

  const invalid: { row: number; value: string; reason: string }[] = [];
  const candidates: { value: string }[] = [];

  rows.forEach((cells, index) => {
    if (!Array.isArray(cells)) return;
    const first = cells.find(
      (cell) => cell != null && String(cell).trim() !== "",
    );
    if (first == null) return;
    const raw = String(first).trim().replace(/\s+/g, " ");
    if (!raw) return;
    if (index === 0 && CLASS_IMPORT_HEADERS.has(raw.toLowerCase())) return;
    const parsed = classSchema.safeParse({ classroom: raw });
    if (!parsed.success) {
      invalid.push({
        row: index + 1,
        value: raw,
        reason: parsed.error.issues[0]?.message ?? "Tidak valid.",
      });
      return;
    }
    candidates.push({ value: parsed.data.classroom });
  });

  if (candidates.length === 0 && invalid.length === 0) {
    return { error: "File Excel tidak berisi nama kelas." };
  }

  const existingRows = await db
    .select({ classroom: classes.classroom })
    .from(classes);
  const existingSet = new Set(existingRows.map((row) => row.classroom));
  const seen = new Set<string>();
  const toInsert: string[] = [];
  let skippedExisting = 0;
  let skippedDuplicate = 0;

  for (const candidate of candidates) {
    if (seen.has(candidate.value)) {
      skippedDuplicate += 1;
      continue;
    }
    seen.add(candidate.value);
    if (existingSet.has(candidate.value)) {
      skippedExisting += 1;
      continue;
    }
    toInsert.push(candidate.value);
  }

  if (toInsert.length > 0) {
    try {
      await db
        .insert(classes)
        .values(toInsert.map((classroom) => ({ classroom })));
    } catch {
      return {
        error: "Gagal mengimpor kelas. Periksa kembali daftar nama kelas.",
      };
    }
    revalidatePath("/classes");
    revalidatePath("/schedules");
    revalidatePath("/dashboard");
  }

  return {
    ok: true,
    imported: toInsert.length,
    skippedExisting,
    skippedDuplicate,
    invalid,
  };
}

export async function deleteClass(
  id: string,
): Promise<{ ok?: boolean; error?: string }> {
  await requireAdmin();
  try {
    await db.delete(classes).where(eq(classes.id, id));
  } catch {
    return { error: "Gagal menghapus kelas." };
  }
  revalidatePath("/classes");
  revalidatePath("/schedules");
  revalidatePath("/dashboard");
  return { ok: true };
}
