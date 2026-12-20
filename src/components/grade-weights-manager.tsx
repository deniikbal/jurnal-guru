"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Percent, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteGradeWeight,
  saveGradeWeight,
} from "@/app/(app)/grade-weights/actions";
import { formatPercent } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type GradeWeightItem = {
  id: string;
  subjectId: string;
  name: string;
  weight: number;
};

export type SubjectOption = { id: string; mapel: string };

export function GradeWeightsManager({
  items,
  subjects,
  selectedSubjectId,
  subjectName,
}: {
  items: GradeWeightItem[];
  subjects: SubjectOption[];
  selectedSubjectId: string;
  subjectName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<GradeWeightItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GradeWeightItem | null>(
    null,
  );
  const [isDeleting, startDelete] = useTransition();
  const [state, formAction, pending] = useActionState(saveGradeWeight, null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(
        editing
          ? "Jenis penilaian berhasil diperbarui."
          : "Jenis penilaian berhasil ditambahkan.",
      );
      setOpen(false);
      setEditing(null);
      router.refresh();
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const total = items.reduce((sum, item) => sum + item.weight, 0);
  const roundedTotal = Math.round(total * 100) / 100;
  const remaining = Math.max(0, Math.round((100 - total) * 100) / 100);

  function openAdd() {
    setEditing(null);
    setOpen(true);
  }

  function openEdit(item: GradeWeightItem) {
    setEditing(item);
    setOpen(true);
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const item = deleteTarget;
    startDelete(async () => {
      const res = await deleteGradeWeight(item.id);
      setDeleteTarget(null);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Jenis penilaian dihapus.");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            {subjectName}: {items.length} jenis penilaian, total bobot{" "}
            <span className="font-medium text-foreground tabular-nums">
              {formatPercent(roundedTotal)}
            </span>
          </span>
          {items.length > 0 ? (
            roundedTotal >= 100 - 1e-6 ? (
              <Badge variant="secondary">Lengkap 100%</Badge>
            ) : (
              <Badge variant="outline">
                Kurang {formatPercent(remaining)}
              </Badge>
            )
          ) : null}
        </div>

        <Dialog
          open={open}
          onOpenChange={(value) => {
            setOpen(value);
            if (!value) setEditing(null);
          }}
        >
          <DialogTrigger asChild>
            <Button onClick={openAdd}>
              <Plus className="size-4" aria-hidden="true" />
              Tambah Jenis Penilaian
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editing
                  ? "Edit Jenis Penilaian"
                  : "Tambah Jenis Penilaian"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Ubah nama atau bobot jenis penilaian."
                  : "Tambahkan jenis penilaian beserta bobot persentasenya."}
              </DialogDescription>
            </DialogHeader>
            <form
              action={formAction}
              key={editing ? `edit-${editing.id}` : "add"}
              className="space-y-4"
            >
              {editing && (
                <input type="hidden" name="id" value={editing.id} />
              )}
              <div className="space-y-2">
                <Label htmlFor="subjectId">Mapel</Label>
                <Select
                  name="subjectId"
                  defaultValue={editing?.subjectId ?? selectedSubjectId}
                >
                  <SelectTrigger id="subjectId" className="w-full">
                    <SelectValue placeholder="Pilih mapel" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.mapel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Jenis Penilaian</Label>
                <Input
                  id="name"
                  name="name"
                  defaultValue={editing?.name ?? ""}
                  placeholder="Contoh: Ulangan Harian"
                  maxLength={60}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="weight">Bobot (%)</Label>
                <Input
                  id="weight"
                  name="weight"
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  max={100}
                  step={0.01}
                  defaultValue={editing?.weight ?? ""}
                  placeholder="Contoh: 30"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Bobot dalam persen. Total semua jenis penilaian maksimal
                  100%.
                </p>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending && (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  )}
                  Simpan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Jenis Penilaian</TableHead>
              <TableHead className="text-right">Bobot</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={3} className="whitespace-normal p-0">
                  <Empty className="rounded-md border-0 py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Percent aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle>Belum ada jenis penilaian</EmptyTitle>
                      <EmptyDescription>
                        Tambahkan jenis penilaian dan bobotnya, misalnya Quiz
                        20% atau ASAS 30%.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatPercent(item.weight)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Edit ${item.name}`}
                      title="Edit"
                      onClick={() => openEdit(item)}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Hapus ${item.name}`}
                      title="Hapus"
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(value) => {
          if (!value) setDeleteTarget(null);
        }}
        title="Hapus Jenis Penilaian?"
        description={
          deleteTarget
            ? `Jenis penilaian "${deleteTarget.name}" (${formatPercent(deleteTarget.weight)}) mapel ${
                subjects.find((s) => s.id === deleteTarget.subjectId)?.mapel ??
                subjectName
              } akan dihapus permanen. Jurnal yang sudah tercatat dengan jenis ini akan kehilangan label jenis penilaiannya.`
            : ""
        }
        pending={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
