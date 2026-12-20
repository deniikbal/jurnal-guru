"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { getAssessmentDetail } from "@/app/(app)/assessments/actions";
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

type Detail = {
  meta: {
    date: string;
    hari: string;
    jamKe: number;
    jamMulai: string;
    jamSelesai: string;
    mapel: string;
    classroom: string;
    teacherName: string | null;
    weightName: string;
    weight: number;
    materi: string;
  };
  scores: { id: string; name: string; nis: string; score: number }[];
  stats: { count: number; avg: number; min: number; max: number };
};

export function AssessmentDetailDialog({
  journalId,
  trigger,
}: {
  journalId: string;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Detail | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);

    getAssessmentDetail(journalId)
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
          setError("Gagal memuat nilai. Periksa koneksi lalu coba lagi.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, journalId]);

  const stats = data
    ? [
        { label: "Siswa dinilai", value: String(data.stats.count) },
        { label: "Rata-rata", value: data.stats.avg.toFixed(1) },
        { label: "Tertinggi", value: data.stats.max.toFixed(1) },
        { label: "Terendah", value: data.stats.min.toFixed(1) },
      ]
    : [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {data
              ? `Nilai ${data.meta.mapel} · ${data.meta.classroom}`
              : "Nilai Penilaian"}
          </DialogTitle>
          <DialogDescription>
            {data
              ? `${data.meta.weightName} (${formatPercent(data.meta.weight)}) · ${formatDateID(data.meta.date)} · ${data.meta.hari} jam ke-${data.meta.jamKe} (${data.meta.jamMulai}–${data.meta.jamSelesai})`
              : "Memuat nilai siswa..."}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Memuat nilai siswa...
          </div>
        ) : error ? (
          <div className="px-4 py-8 text-center text-xs text-destructive">
            {error}
          </div>
        ) : data ? (
          <>
            <div className="space-y-3 px-4 py-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-md border border-foreground/30 bg-card p-2 text-center"
                  >
                    <p className="text-xs text-muted-foreground">
                      {stat.label}
                    </p>
                    <p className="text-lg font-semibold tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Materi</p>
                <p className="text-sm text-foreground/90">
                  {data.meta.materi}
                </p>
              </div>

              {data.scores.length === 0 ? (
                <p className="rounded-md border border-foreground/30 bg-card p-4 text-center text-xs text-muted-foreground">
                  Belum ada nilai siswa pada penilaian ini.
                </p>
              ) : (
                <ul className="divide-y divide-foreground/20 rounded-md border border-foreground/30">
                  {data.scores.map((student) => (
                    <li
                      key={student.id}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {student.name}
                        </p>
                        <p className="font-mono text-xs tabular-nums text-muted-foreground">
                          {student.nis}
                        </p>
                      </div>
                      <p className="text-base font-semibold tabular-nums">
                        {student.score}
                      </p>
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
              >
                Tutup
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
