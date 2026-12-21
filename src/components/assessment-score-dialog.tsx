"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  getAssessmentEntry,
  saveAssessmentScores,
} from "@/app/(app)/assessments/actions";
import { formatDateID, formatPercent } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Entry = {
  meta: {
    assessmentName: string | null;
    weightName: string;
    weight: number;
    mapel: string;
    classroom: string;
    date: string;
    hari: string;
    jamKe: number;
    jamMulai: string;
    jamSelesai: string;
    materi: string;
  };
  students: { id: string; name: string; nis: string; score: number | null }[];
};

export function AssessmentScoreDialog({
  journalId,
  trigger,
}: {
  journalId: string;
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Entry | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);

    getAssessmentEntry(journalId)
      .then((res) => {
        if (cancelled) return;
        if ("error" in res) {
          setError(res.error);
          return;
        }
        setData(res);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Gagal memuat data nilai. Periksa koneksi lalu coba lagi.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, journalId]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const res = await saveAssessmentScores(formData);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Nilai berhasil disimpan.");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {data
              ? `Nilai ${data.meta.assessmentName ?? data.meta.weightName} (${formatPercent(data.meta.weight)})`
              : "Isi Nilai"}
          </DialogTitle>
          <DialogDescription>
            {data
              ? `${data.meta.mapel} · ${data.meta.classroom} · ${formatDateID(data.meta.date)} · ${data.meta.hari} jam ke-${data.meta.jamKe} (${data.meta.jamMulai}–${data.meta.jamSelesai})`
              : "Memuat data nilai..."}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Memuat data nilai...
          </div>
        ) : error ? (
          <div className="px-4 py-8 text-center text-xs text-destructive">
            {error}
          </div>
        ) : data ? (
          <form
            key={`${journalId}|${data.meta.weightName}`}
            onSubmit={handleSubmit}
          >
            <input type="hidden" name="journalId" value={journalId} />
            <div className="space-y-3 px-4 py-3">
              <p className="text-xs text-muted-foreground">
                Isi nilai 0–100 untuk siswa yang dinilai. Kosongkan siswa yang
                tidak dinilai.
              </p>
              {data.students.length === 0 ? (
                <p className="rounded-md border border-foreground/30 bg-card p-4 text-center text-xs text-muted-foreground">
                  Belum ada siswa di kelas {data.meta.classroom}.
                </p>
              ) : (
                <ul className="space-y-2">
                  {data.students.map((student) => (
                    <li
                      key={student.id}
                      className="flex flex-wrap items-center gap-2 rounded-md border border-foreground/30 bg-card p-2"
                    >
                      <div className="min-w-0 flex-1 basis-32">
                        <p className="truncate text-sm font-medium">
                          {student.name}
                        </p>
                        <p className="font-mono text-xs tabular-nums text-muted-foreground">
                          {student.nis}
                        </p>
                      </div>
                      <Input
                        name={`score_${student.id}`}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={100}
                        step={0.5}
                        defaultValue={student.score ?? ""}
                        placeholder="0–100"
                        aria-label={`Nilai ${student.name}`}
                        className="w-24 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={pending}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={pending || data.students.length === 0}
              >
                {pending && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                Simpan Nilai
              </Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
