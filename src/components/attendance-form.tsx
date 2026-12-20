"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { saveAttendance } from "@/app/(app)/attendance/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type AttendanceStudent = { id: string; name: string; nis: string };

export type AttendanceExisting = Record<
  string,
  { status: string; notes: string | null }
>;

const STATUSES = ["Hadir", "Sakit", "Izin", "Alpa"] as const;
type Status = (typeof STATUSES)[number];

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending && (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      )}
      Simpan Kehadiran
    </Button>
  );
}

export function AttendanceForm({
  scheduleId,
  date,
  students,
  existing,
}: {
  scheduleId: string;
  date: string;
  students: AttendanceStudent[];
  existing: AttendanceExisting;
}) {
  const [rows, setRows] = useState<
    Record<string, { status: Status; notes: string }>
  >(() => {
    const initial: Record<string, { status: Status; notes: string }> = {};
    for (const student of students) {
      const prev = existing[student.id];
      const status =
        prev && (STATUSES as readonly string[]).includes(prev.status)
          ? (prev.status as Status)
          : "Hadir";
      initial[student.id] = { status, notes: prev?.notes ?? "" };
    }
    return initial;
  });

  const counts: Record<Status, number> = {
    Hadir: 0,
    Sakit: 0,
    Izin: 0,
    Alpa: 0,
  };
  for (const student of students) {
    const status = rows[student.id]?.status ?? "Hadir";
    counts[status] += 1;
  }

  function setStatus(id: string, status: Status) {
    setRows((prev) => ({
      ...prev,
      [id]: { status, notes: prev[id]?.notes ?? "" },
    }));
  }

  function setNotes(id: string, notes: string) {
    setRows((prev) => ({
      ...prev,
      [id]: { status: prev[id]?.status ?? "Hadir", notes },
    }));
  }

  function markAllHadir() {
    setRows((prev) => {
      const next = { ...prev };
      for (const student of students) {
        next[student.id] = {
          status: "Hadir",
          notes: prev[student.id]?.notes ?? "",
        };
      }
      return next;
    });
  }

  return (
    <form action={saveAttendance} className="space-y-4">
      <input type="hidden" name="scheduleId" value={scheduleId} />
      <input type="hidden" name="date" value={date} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Ketuk tombol status untuk mengubah kehadiran siswa. Semua siswa
          default Hadir.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={markAllHadir}
        >
          Tandai semua Hadir
        </Button>
      </div>

      <ul className="space-y-2">
        {students.map((student) => {
          const row = rows[student.id] ?? { status: "Hadir" as Status, notes: "" };
          const showNotes = row.status !== "Hadir" || row.notes !== "";
          return (
            <li
              key={student.id}
              className="rounded-md border border-foreground/30 bg-card p-3"
            >
              <input
                type="hidden"
                name={`status_${student.id}`}
                value={row.status}
              />
              {!showNotes && (
                <input
                  type="hidden"
                  name={`notes_${student.id}`}
                  value={row.notes}
                />
              )}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <div className="min-w-0 sm:w-52 sm:shrink-0">
                  <p className="truncate text-sm font-medium">
                    {student.name}
                  </p>
                  <p className="font-mono text-xs tabular-nums text-muted-foreground">
                    {student.nis}
                  </p>
                </div>
                <div
                  role="group"
                  aria-label={`Status kehadiran ${student.name}`}
                  className="grid grid-cols-4 gap-1 sm:w-[300px] sm:shrink-0"
                >
                  {STATUSES.map((status) => (
                    <Button
                      key={status}
                      type="button"
                      size="sm"
                      variant={
                        row.status === status
                          ? status === "Alpa"
                            ? "destructive"
                            : "default"
                          : "outline"
                      }
                      aria-pressed={row.status === status}
                      onClick={() => setStatus(student.id, status)}
                      className="px-2 text-xs"
                    >
                      {status}
                    </Button>
                  ))}
                </div>
                {showNotes && (
                  <Input
                    name={`notes_${student.id}`}
                    value={row.notes}
                    onChange={(event) =>
                      setNotes(student.id, event.target.value)
                    }
                    placeholder="Catatan (opsional)"
                    aria-label={`Catatan kehadiran ${student.name}`}
                    maxLength={300}
                    className="sm:min-w-0 sm:flex-1"
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-foreground/20 bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Badge variant="secondary">Hadir {counts.Hadir}</Badge>
            <Badge variant="outline">Sakit {counts.Sakit}</Badge>
            <Badge variant="outline">Izin {counts.Izin}</Badge>
            <Badge variant={counts.Alpa > 0 ? "destructive" : "outline"}>
              Alpa {counts.Alpa}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/attendance">Batal</Link>
            </Button>
            <SubmitButton />
          </div>
        </div>
      </div>
    </form>
  );
}
