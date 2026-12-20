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
