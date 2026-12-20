"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import {
  saveJournal,
  type JournalActionState,
} from "@/app/(app)/journals/actions";
import { formatPercent } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

export type JournalStudent = { id: string; name: string; nis: string };

export type JournalExisting = {
  materi: string;
  hasAssessment: boolean;
  gradeWeightId: string | null;
  scores: Record<string, number | null>;
} | null;

export type JournalWeight = { id: string; name: string; weight: number };

const initialState: JournalActionState = null;

export function JournalForm({
  scheduleId,
  date,
  students,
  weights,
  subjectName,
  existing,
}: {
  scheduleId: string;
  date: string;
  students: JournalStudent[];
  weights: JournalWeight[];
  subjectName: string;
  existing: JournalExisting;
}) {
  const router = useRouter();
  const [hasAssessment, setHasAssessment] = useState(
    existing?.hasAssessment ?? false,
  );
  const [state, formAction, pending] = useActionState(
    saveJournal,
    initialState,
  );

  useEffect(() => {
    if (state?.ok) {
      toast.success("Jurnal berhasil disimpan.");
      router.push(`/journals?from=${date}&to=${date}`);
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="scheduleId" value={scheduleId} />
      <input type="hidden" name="date" value={date} />

      <div className="space-y-2">
        <Label htmlFor="materi">Materi / Kegiatan Pembelajaran</Label>
        <Textarea
          id="materi"
          name="materi"
          defaultValue={existing?.materi ?? ""}
          placeholder="Contoh: Persamaan linear satu variabel, latihan soal 1 sampai 5"
          rows={4}
          maxLength={2000}
          required
        />
      </div>

      <div className="flex items-center gap-3 rounded-md border border-foreground/30 bg-card p-3">
        <Switch
          id="hasAssessment"
          name="hasAssessment"
          checked={hasAssessment}
          onCheckedChange={setHasAssessment}
        />
        <Label htmlFor="hasAssessment" className="cursor-pointer">
          Ada penilaian pada pertemuan ini
        </Label>
      </div>

      {hasAssessment && (
        <div className="space-y-4 rounded-md border border-foreground/30 bg-card p-4">
          {weights.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Belum ada jenis penilaian untuk mapel {subjectName}. Minta admin
              menambahkannya di menu Bobot Nilai (misalnya Quiz 20%, ASAS
              30%).
            </p>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="gradeWeightId">Jenis penilaian</Label>
              <Select
                name="gradeWeightId"
                defaultValue={
                  existing?.gradeWeightId &&
                  weights.some((w) => w.id === existing.gradeWeightId)
                    ? existing.gradeWeightId
                    : weights[0].id
                }
              >
                <SelectTrigger id="gradeWeightId" className="w-[260px]">
                  <SelectValue placeholder="Pilih jenis" />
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
          )}

          {students.length === 0 ? (
            <Empty className="rounded-md border-0 py-6">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <UsersRound aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>Belum ada student di kelas ini</EmptyTitle>
                <EmptyDescription>
                  Tambahkan student ke kelas jadwal ini agar bisa dinilai.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <div className="overflow-x-auto rounded-md border border-foreground/30">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama</TableHead>
                      <TableHead>NIS</TableHead>
                      <TableHead>Nilai (0–100)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell className="font-medium">
                          {student.name}
                        </TableCell>
                        <TableCell>{student.nis}</TableCell>
                        <TableCell>
                          <Input
                            name={`score_${student.id}`}
                            type="number"
                            min={0}
                            max={100}
                            step={0.5}
                            defaultValue={
                              existing?.scores?.[student.id] ?? ""
                            }
                            placeholder="Kosongkan jika tidak dinilai"
                            className="w-[220px]"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground">
                Siswa yang kolom nilainya dikosongkan tidak dinilai pada
                penilaian ini.
              </p>
            </>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button asChild variant="outline">
          <Link href="/journals">Batal</Link>
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          Simpan Jurnal
        </Button>
      </div>
    </form>
  );
}
