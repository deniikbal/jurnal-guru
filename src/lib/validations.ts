import { z } from "zod";

export const activityInputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Jam tidak valid"),
  subject: z
    .string()
    .trim()
    .min(1, "Mata pelajaran wajib diisi")
    .max(100, "Mata pelajaran terlalu panjang"),
  className: z
    .string()
    .trim()
    .min(1, "Kelas wajib diisi")
    .max(50, "Kelas terlalu panjang"),
  notes: z
    .string()
    .trim()
    .max(500, "Catatan maksimal 500 karakter")
    .optional()
    .default(""),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const teacherSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: z.string().trim().email("Format email tidak valid"),
  password: z
    .string()
    .min(6, "Password minimal 6 karakter")
    .max(100, "Password terlalu panjang"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Password lama wajib diisi"),
  newPassword: z
    .string()
    .min(6, "Password baru minimal 6 karakter")
    .max(100, "Password baru terlalu panjang"),
});

export const resetPasswordSchema = z.object({
  id: z.string().uuid("Akun tidak valid"),
  newPassword: z
    .string()
    .min(6, "Password minimal 6 karakter")
    .max(100, "Password terlalu panjang"),
});

export const classSchema = z.object({
  classroom: z
    .string()
    .trim()
    .min(1, "Nama kelas wajib diisi")
    .max(50, "Nama kelas terlalu panjang"),
});

export const subjectSchema = z.object({
  mapel: z
    .string()
    .trim()
    .min(1, "Nama mapel wajib diisi")
    .max(100, "Nama mapel terlalu panjang"),
});

export const DAYS = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const;

export const scheduleSchema = z
  .object({
    hari: z.enum(DAYS),
    jamKe: z.coerce
      .number()
      .int()
      .min(1, "Jam ke minimal 1")
      .max(10, "Jam ke maksimal 10"),
    jamMulai: z.string().regex(/^\d{2}:\d{2}$/, "Jam mulai tidak valid"),
    jamSelesai: z.string().regex(/^\d{2}:\d{2}$/, "Jam selesai tidak valid"),
    mapelId: z.string().uuid("Mapel wajib dipilih"),
    classroomId: z.string().uuid("Kelas wajib dipilih"),
    teacherId: z
      .string()
      .uuid("Guru tidak valid")
      .optional()
      .or(z.literal("none"))
      .or(z.literal("")),
  })
  .refine((data) => data.jamSelesai > data.jamMulai, {
    message: "Jam selesai harus setelah jam mulai",
    path: ["jamSelesai"],
  });

export const ATTENDANCE_STATUSES = [
  "Hadir",
  "Sakit",
  "Izin",
  "Alpa",
] as const;

export const attendanceStatusSchema = z.enum(ATTENDANCE_STATUSES);

export const attendanceSessionSchema = z.object({
  scheduleId: z.string().uuid("Jadwal tidak valid"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
});

export const gradeWeightSchema = z.object({
  subjectId: z.string().uuid("Mapel wajib dipilih"),
  name: z
    .string()
    .trim()
    .min(2, "Nama jenis penilaian minimal 2 karakter")
    .max(60, "Nama jenis penilaian terlalu panjang"),
  weight: z.coerce
    .number({ error: "Bobot harus berupa angka" })
    .min(0.01, "Bobot minimal 0,01%")
    .max(100, "Bobot maksimal 100%"),
});

export const assessmentNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama penilaian minimal 2 karakter")
    .max(80, "Nama penilaian terlalu panjang"),
  gradeWeightId: z.string().uuid("Bobot nilai wajib dipilih"),
});

export const journalAssessmentSchema = z.object({
  gradeWeightId: z.string().uuid("Bobot nilai tidak valid"),
  assessmentNameId: z.string().uuid("Nama penilaian tidak valid"),
});

export const journalInputSchema = z.object({
  materi: z
    .string()
    .trim()
    .min(3, "Materi wajib diisi (minimal 3 karakter)")
    .max(2000, "Materi terlalu panjang (maksimal 2000 karakter)"),
});

export const studentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter")
    .max(100, "Nama terlalu panjang"),
  gender: z.enum(["L", "P"]),
  nis: z
    .string()
    .trim()
    .min(1, "NIS wajib diisi")
    .max(30, "NIS terlalu panjang"),
  classroomId: z.string().uuid("Kelas wajib dipilih"),
});
