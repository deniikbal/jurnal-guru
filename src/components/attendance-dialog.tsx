"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  getAttendanceSession,
  saveAttendance,
} from "@/app/(app)/attendance/actions";
import { ATTENDANCE_BADGE_STYLES } from "@/lib/attendance-styles";
import { formatDateID } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const STATUSES = ["Hadir", "Sakit", "Izin", "Alpa"] as const;
type Status = (typeof STATUSES)[number];

const STATUS_STYLES: Record<Status, { active: string; idle: string }> = {
  Hadir: {
    active:
      "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
    idle: "border-primary/40 bg-accent text-accent-foreground hover:bg-primary/10 hover:text-accent-foreground",
  },
  Sakit: {
    active:
      "border-amber-700 bg-amber-700 text-white hover:bg-amber-800 hover:text-white",
    idle: "border-amber-700/40 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:text-amber-900",
  },
  Izin: {
    active:
      "border-sky-700 bg-sky-700 text-white hover:bg-sky-800 hover:text-white",
    idle: "border-sky-700/40 bg-sky-50 text-sky-800 hover:bg-sky-100 hover:text-sky-900",
  },
  Alpa: {
    active:
      "border-destructive bg-destructive text-white hover:bg-destructive/90 hover:text-white",
    idle: "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 hover:text-destructive",
  },
};

type Row = { status: Status; notes: string };

export function AttendanceDialog({
  scheduleId,
  date,
  trigger,
}: {
  scheduleId: string;
  date: string;
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{
    hari: string;
    jamKe: number;
    jamMulai: string;
    jamSelesai: string;
    mapel: string;
    classroom: string;
    teacherName: string | null;
  } | null>(null);
  const [students, setStudents] = useState<
    { id: string; name: string; nis: string }[]
  >([]);
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setMeta(null);
    setStudents([]);
    setRows({});

    getAttendanceSession(scheduleId, date)
      .then((res) => {
        if (cancelled) return;
        if ("error" in res) {
          setError(res.error);
          return;
        }
        setMeta(res.meta);
        setStudents(res.students);
        const initial: Record<string, Row> = {};
        for (const student of res.students) {
          const prev = res.existing[student.id];
          const status =
            prev && (STATUSES as readonly string[]).includes(prev.status)
              ? (prev.status as Status)
              : "Hadir";
          initial[student.id] = { status, notes: prev?.notes ?? "" };
        }
        setRows(initial);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Gagal memuat data kehadiran. Periksa koneksi lalu coba lagi.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, scheduleId, date]);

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

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const res = await saveAttendance(formData);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Kehadiran berhasil disimpan.");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="data-[size=default]:max-w-[calc(100%-2rem)] sm:max-w-2xl data-[size=default]:sm:max-w-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {meta
              ? `Isi Kehadiran: ${meta.mapel} · ${meta.classroom}`
              : "Isi Kehadiran"}
          </AlertDialogTitle>
          <AlertDialogDescription className="px-0 py-0 text-table-header-foreground">
            {meta
              ? `${formatDateID(date)} · ${meta.hari} jam ke-${meta.jamKe} (${meta.jamMulai}–${meta.jamSelesai})${meta.teacherName ? ` · ${meta.teacherName}` : ""}`
              : "Memuat data sesi..."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {loading ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            Memuat data kehadiran...
          </div>
        ) : error ? (
          <div className="px-4 py-8 text-center text-xs text-destructive">
            {error}
          </div>
        ) : students.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            Belum ada siswa di kelas ini. Tambahkan siswa di menu Siswa.
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <input type="hidden" name="scheduleId" value={scheduleId} />
            <input type="hidden" name="date" value={date} />
            <div className="max-h-[55vh] space-y-3 overflow-y-auto px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  Ketuk tombol status untuk mengubah kehadiran siswa.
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
                  const row = rows[student.id] ?? {
                    status: "Hadir" as Status,
                    notes: "",
                  };
                  const showNotes =
                    row.status !== "Hadir" || row.notes !== "";
                  return (
                    <li
                      key={student.id}
                      className="rounded-md border border-foreground/30 bg-card p-2.5"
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
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="min-w-0 flex-1 basis-40">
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
                          className="grid w-full grid-cols-4 gap-1 sm:w-[320px]"
                        >
                          {STATUSES.map((status) => (
                            <Button
                              key={status}
                              type="button"
                              size="sm"
                              variant="outline"
                              aria-pressed={row.status === status}
                              className={cn(
                                "px-2 text-xs",
                                row.status === status
                                  ? STATUS_STYLES[status].active
                                  : STATUS_STYLES[status].idle,
                              )}
                              onClick={() => setStatus(student.id, status)}
                            >
                              {status}
                            </Button>
                          ))}
                        </div>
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
                          className="mt-2"
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            <AlertDialogFooter className="sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <Badge
                  variant="outline"
                  className={ATTENDANCE_BADGE_STYLES.Hadir}
                >
                  Hadir {counts.Hadir}
                </Badge>
                <Badge
                  variant="outline"
                  className={ATTENDANCE_BADGE_STYLES.Sakit}
                >
                  Sakit {counts.Sakit}
                </Badge>
                <Badge
                  variant="outline"
                  className={ATTENDANCE_BADGE_STYLES.Izin}
                >
                  Izin {counts.Izin}
                </Badge>
                <Badge
                  variant="outline"
                  className={ATTENDANCE_BADGE_STYLES.Alpa}
                >
                  Alpa {counts.Alpa}
                </Badge>
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <AlertDialogCancel disabled={pending}>Batal</AlertDialogCancel>
                <Button type="submit" disabled={pending}>
                  {pending && (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  Simpan Kehadiran
                </Button>
              </div>
            </AlertDialogFooter>
          </form>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
