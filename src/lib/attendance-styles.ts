export type AttendanceStatus = "Hadir" | "Sakit" | "Izin" | "Alpa";

/**
 * Warna badge status kehadiran — seragam dengan tombol status di dialog
 * (Hadir pinus/mint dari palet Kagiro, Sakit amber, Izin sky, Alpa destructive).
 */
export const ATTENDANCE_BADGE_STYLES: Record<AttendanceStatus, string> = {
  Hadir: "border-primary/40 bg-accent text-accent-foreground",
  Sakit: "border-amber-700/40 bg-amber-50 text-amber-800",
  Izin: "border-sky-700/40 bg-sky-50 text-sky-800",
  Alpa: "border-destructive/40 bg-destructive/10 text-destructive",
};
