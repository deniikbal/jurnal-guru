"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { kinerjaSettings } from "@/lib/db/schema";
import { isUuid } from "@/lib/ids";
import { isKinerjaTingkat } from "@/lib/kinerja-report";

export type KinerjaSettingsState = { ok?: boolean; error?: string } | null;

export async function saveKinerjaSettings(
  _prev: KinerjaSettingsState,
  formData: FormData,
): Promise<KinerjaSettingsState> {
  const session = await requireSession();
  const text = (key: string) => String(formData.get(key) ?? "").trim();
  const num = (key: string) => Number(String(formData.get(key) ?? "").replace(",", "."));

  const teacherName = text("teacherName") || session.name;
  const teacherNip = text("teacherNip");
  const schoolName = text("schoolName");
  const principalName = text("principalName");
  const principalNip = text("principalNip");
  const mapelIdRaw = text("mapelId");
  const tingkatRaw = text("tingkat");
  const indikator = text("indikator");
  const targetSiswa = num("targetSiswa");
  const targetKualitas = num("targetKualitas");
  const targetBulan = num("targetBulan");
  const periodStartMonth = num("periodStartMonth");
  const tempat = text("tempat") || "Bantarujeg";

  if (!schoolName) return { error: "Nama sekolah wajib diisi." };
  if (!isKinerjaTingkat(tingkatRaw)) return { error: "Tingkat kelas tidak valid." };
  if (!isUuid(mapelIdRaw)) return { error: "Mata pelajaran belum dipilih." };
  if (!Number.isFinite(targetSiswa) || targetSiswa <= 0 || targetSiswa > 100000) {
    return { error: "Target siswa harus angka lebih dari 0." };
  }
  if (!Number.isFinite(targetKualitas) || targetKualitas < 0 || targetKualitas > 100) {
    return { error: "Target kualitas harus 0–100." };
  }
  if (!Number.isFinite(targetBulan) || targetBulan <= 0 || targetBulan > 12) {
    return { error: "Target waktu harus 1–12 bulan." };
  }
  if (!Number.isInteger(periodStartMonth) || periodStartMonth < 1 || periodStartMonth > 12) {
    return { error: "Bulan awal periode tidak valid." };
  }

  const values = {
    teacherName,
    teacherNip: teacherNip || null,
    schoolName,
    principalName: principalName || null,
    principalNip: principalNip || null,
    mapelId: mapelIdRaw,
    tingkat: tingkatRaw,
    indikator: indikator || null,
    targetSiswa: Math.round(targetSiswa),
    targetKualitas,
    targetBulan: Math.round(targetBulan),
    periodStartMonth,
    tempat,
    updatedAt: new Date(),
  };

  const existing = await db
    .select({ id: kinerjaSettings.id })
    .from(kinerjaSettings)
    .where(eq(kinerjaSettings.userId, session.userId))
    .limit(1);

  if (existing[0]) {
    await db
      .update(kinerjaSettings)
      .set(values)
      .where(eq(kinerjaSettings.userId, session.userId));
  } else {
    await db.insert(kinerjaSettings).values({ ...values, userId: session.userId });
  }

  revalidatePath("/laporan-kinerja");
  revalidatePath("/laporan-kinerja/pengaturan");
  return { ok: true };
}
