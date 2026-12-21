import { sql, type SQL } from "drizzle-orm";
import { classes } from "@/lib/db/schema";

/**
 * Urutan natural nama kelas: "X 1", "X 2", ..., "X 10", "XI MIPA 1".
 * Kelas tanpa nama (null) diletakkan paling akhir.
 */
export function sortClassesNatural<T extends { label: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    a.label.localeCompare(b.label, "id", { numeric: true }),
  );
}

export function classNaturalOrder(): SQL[] {
  return [
    sql`${classes.classroom} is null`,
    sql`regexp_replace(${classes.classroom}, '[0-9]+', '')`,
    sql`coalesce(nullif(regexp_replace(${classes.classroom}, '[^0-9]', '', 'g'), '')::int, 0)`,
    sql`${classes.classroom}`,
  ];
}
