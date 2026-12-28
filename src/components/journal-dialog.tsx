"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PenLine } from "lucide-react";
import { toast } from "sonner";
import {
  draftMateriAction,
  getJournalSession,
  saveJournal,
  type JournalExisting,
} from "@/app/(app)/journals/actions";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export type JournalScheduleOption = { id: string; label: string };

type Meta = {
  hari: string;
  jamKe: number;
  jamMulai: string;
  jamSelesai: string;
  mapel: string;
  classroom: string;
  teacherName: string | null;
};

type Student = { id: string; name: string; nis: string };
type Weight = { id: string; name: string; weight: number };
type AssessmentName = { id: string; gradeWeightId: string; name: string };

export function JournalDialog({
  trigger,
  scheduleId,
  date,
  schedules,
  defaultDate,
}: {
  trigger: React.ReactNode;
  scheduleId?: string;
  date?: string;
  schedules?: JournalScheduleOption[];
  defaultDate?: string;
}) {
  const router = useRouter();
  const manual = !scheduleId || !date;
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [weights, setWeights] = useState<Weight[]>([]);
  const [assessmentNames, setAssessmentNames] = useState<AssessmentName[]>([]);
  const [selWeightId, setSelWeightId] = useState("");
  const [selAssessmentId, setSelAssessmentId] = useState("");
  const [existing, setExisting] = useState<JournalExisting | null>(null);
  const [hasAssessment, setHasAssessment] = useState(false);
  const [selScheduleId, setSelScheduleId] = useState(
    schedules?.[0]?.id ?? "",
  );
  const [selDate, setSelDate] = useState(defaultDate ?? "");
  const [pending, startTransition] = useTransition();
  const materiRef = useRef<HTMLTextAreaElement>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiTopik, setAiTopik] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  const activeScheduleId = scheduleId ?? selScheduleId;
  const activeDate = date ?? selDate;
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(activeDate);

  useEffect(() => {
    if (!open) return;
    if (!activeScheduleId || !dateValid) {
      setMeta(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setMeta(null);
    setStudents([]);
    setWeights([]);
    setAssessmentNames([]);
    setSelWeightId("");
    setSelAssessmentId("");
    setExisting(null);

    getJournalSession(activeScheduleId, activeDate)
      .then((res) => {
        if (cancelled) return;
        if ("error" in res) {
          setError(res.error);
          return;
        }
        setMeta(res.meta);
        setStudents(res.students);
        setWeights(res.weights);
        const names = res.assessmentNames ?? [];
        setAssessmentNames(names);
        const weightId =
          res.existing?.gradeWeightId &&
          res.weights.some((w) => w.id === res.existing?.gradeWeightId)
            ? res.existing.gradeWeightId
            : res.weights[0]?.id ?? "";
        const namesForWeight = names.filter(
          (item) => item.gradeWeightId === weightId,
        );
        const assessmentId =
          res.existing?.assessmentNameId &&
          namesForWeight.some(
            (item) => item.id === res.existing?.assessmentNameId,
          )
            ? res.existing.assessmentNameId
            : namesForWeight[0]?.id ?? "";
        setSelWeightId(weightId);
        setSelAssessmentId(assessmentId);
        setExisting(res.existing);
        setHasAssessment(res.existing?.hasAssessment ?? false);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Gagal memuat data jurnal. Periksa koneksi lalu coba lagi.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, activeScheduleId, activeDate, dateValid]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const res = await saveJournal(formData);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Jurnal berhasil disimpan.");
      setOpen(false);
      router.refresh();
    });
  }

  const assessmentOptions = assessmentNames.filter(
    (item) => item.gradeWeightId === selWeightId,
  );

  function runAiDraft() {
    if (!meta || aiBusy) return;
    const topik = aiTopik.trim();
    if (topik.length < 3) {
      toast.error("Tulis dulu topik atau inti kegiatannya.");
      return;
    }
    setAiBusy(true);
    startTransition(async () => {
      const res = await draftMateriAction({
        mapel: meta.mapel,
        kelas: meta.classroom,
        topik,
      });
      setAiBusy(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (materiRef.current) {
        materiRef.current.value = res.materi;
        materiRef.current.focus();
      }
      setAiOpen(false);
      setAiTopik("");
      toast.success("Materi tersusun. Bisa disunting sebelum disimpan.");
    });
  }

  function changeWeight(value: string) {
    setSelWeightId(value);
    const first = assessmentNames.find(
      (item) => item.gradeWeightId === value,
    );
    setSelAssessmentId(first?.id ?? "");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {meta
              ? `${existing ? "Edit Jurnal" : "Isi Jurnal"}: ${meta.mapel} · ${meta.classroom}`
              : "Isi Jurnal"}
          </DialogTitle>
          <DialogDescription>
            {meta
              ? `${formatDateID(activeDate)} · ${meta.hari} jam ke-${meta.jamKe} (${meta.jamMulai}–${meta.jamSelesai})${meta.teacherName ? ` · ${meta.teacherName}` : ""}`
              : manual
                ? "Pilih jadwal dan tanggal, lalu isi materi pembelajaran."
                : "Memuat data sesi..."}
          </DialogDescription>
        </DialogHeader>

        {manual && (
          <div className="grid gap-3 px-4 pt-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="journal-schedule">Jadwal</Label>
              <Select value={selScheduleId} onValueChange={setSelScheduleId}>
                <SelectTrigger id="journal-schedule" className="w-full">
                  <SelectValue placeholder="Pilih jadwal" />
                </SelectTrigger>
                <SelectContent>
                  {(schedules ?? []).map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="journal-date">Tanggal</Label>
              <Input
                id="journal-date"
                type="date"
                value={selDate}
                onChange={(event) => setSelDate(event.target.value)}
              />
            </div>
          </div>
        )}

        {!activeScheduleId || !dateValid ? (
          <div className="px-4 py-6 text-center text-xs text-muted-foreground">
            Pilih jadwal dan tanggal untuk mengisi jurnal.
          </div>
        ) : loading ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            Memuat data jurnal...
          </div>
        ) : error ? (
          <div className="px-4 py-8 text-center text-xs text-destructive">
            {error}
          </div>
        ) : meta ? (
          <form
            key={`${activeScheduleId}|${activeDate}`}
            onSubmit={handleSubmit}
          >
            <input type="hidden" name="scheduleId" value={activeScheduleId} />
            <input type="hidden" name="date" value={activeDate} />
            <input
              type="hidden"
              name="hasAssessment"
              value={hasAssessment ? "true" : "false"}
            />

            <div className="space-y-4 px-4 py-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="journal-materi">
                    Materi / Kegiatan Pembelajaran
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAiOpen((v) => !v)}
                    aria-expanded={aiOpen}
                  >
                    <PenLine className="size-4" aria-hidden="true" />
                    Tulis dengan AI
                  </Button>
                </div>
                {aiOpen && (
                  <div className="space-y-2 rounded-md border border-foreground/30 bg-card p-3">
                    <Label htmlFor="journal-ai-topik">
                      Topik atau inti kegiatan
                    </Label>
                    <Input
                      id="journal-ai-topik"
                      value={aiTopik}
                      onChange={(event) => setAiTopik(event.target.value)}
                      placeholder="Contoh: praktik mengolah bahan pangan setengah jadi"
                      maxLength={300}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          runAiDraft();
                        }
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-muted-foreground">
                        Draf disusun dari mapel dan kelas sesi ini, lalu bisa
                        disunting sebelum disimpan.
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        onClick={runAiDraft}
                        disabled={aiBusy || aiTopik.trim().length < 3}
                      >
                        {aiBusy ? (
                          <Loader2
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <PenLine className="size-4" aria-hidden="true" />
                        )}
                        Susun materi
                      </Button>
                    </div>
                  </div>
                )}
                <Textarea
                  id="journal-materi"
                  name="materi"
                  ref={materiRef}
                  defaultValue={existing?.materi ?? ""}
                  placeholder="Contoh: Persamaan linear satu variabel, latihan soal 1 sampai 5"
                  rows={3}
                  maxLength={2000}
                  required
                  autoFocus
                />
              </div>

              <div className="flex items-center gap-3 rounded-md border border-foreground/30 bg-card p-3">
                <Switch
                  className="[@media(pointer:coarse)]:after:-inset-y-3.5"
                  id="journal-assessment"
                  checked={hasAssessment}
                  onCheckedChange={setHasAssessment}
                />
                <Label htmlFor="journal-assessment" className="cursor-pointer">
                  Ada penilaian pada pertemuan ini
                </Label>
              </div>

              {hasAssessment && (
                <div className="space-y-3 rounded-md border border-foreground/30 bg-card p-3">
                  {weights.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Belum ada bobot nilai untuk mapel {meta.mapel}.
                      Tambahkan dulu di menu Bobot Nilai, atau matikan pilihan
                      Ada penilaian.
                    </p>
                  ) : (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="journal-weight">Bobot Nilai</Label>
                          <Select
                            value={selWeightId}
                            onValueChange={changeWeight}
                          >
                            <SelectTrigger
                              id="journal-weight"
                              className="w-full"
                            >
                              <SelectValue placeholder="Pilih bobot nilai" />
                            </SelectTrigger>
                            <SelectContent>
                              {weights.map((weight) => (
                                <SelectItem key={weight.id} value={weight.id}>
                                  {weight.name} ({formatPercent(weight.weight)})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="journal-assessment-name">
                            Nama Penilaian
                          </Label>
                          {assessmentOptions.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              Belum ada nama penilaian untuk bobot ini.
                              Tambahkan dulu di menu Penilaian, tab Nama
                              Penilaian.
                            </p>
                          ) : (
                            <Select
                              value={selAssessmentId}
                              onValueChange={setSelAssessmentId}
                            >
                              <SelectTrigger
                                id="journal-assessment-name"
                                className="w-full"
                              >
                                <SelectValue placeholder="Pilih nama penilaian" />
                              </SelectTrigger>
                              <SelectContent>
                                {assessmentOptions.map((item) => (
                                  <SelectItem key={item.id} value={item.id}>
                                    {item.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      </div>
                      <input
                        type="hidden"
                        name="gradeWeightId"
                        value={selWeightId}
                      />
                      <input
                        type="hidden"
                        name="assessmentNameId"
                        value={selAssessmentId}
                      />

                      {students.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Belum ada siswa di kelas {meta.classroom}.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-xs text-muted-foreground">
                            Isi nilai 0–100 untuk siswa yang dinilai. Kosongkan
                            yang tidak dinilai.
                          </p>
                          <ul className="space-y-2">
                            {students.map((student) => (
                              <li
                                key={student.id}
                                className="flex flex-wrap items-center gap-2 rounded-md border border-foreground/25 bg-background p-2"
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
                                  defaultValue={
                                    existing?.scores?.[student.id] ?? ""
                                  }
                                  placeholder="0–100"
                                  aria-label={`Nilai ${student.name}`}
                                  className="w-24 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                />
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>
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
                disabled={
                  pending || (hasAssessment && (!selWeightId || !selAssessmentId))
                }
              >
                {pending && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                Simpan Jurnal
              </Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
