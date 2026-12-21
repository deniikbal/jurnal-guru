"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteAssessmentName,
  saveAssessmentName,
} from "@/app/(app)/assessments/actions";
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
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListPagination } from "@/components/list-pagination";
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

export type AssessmentCatalogItem = {
  id: string;
  name: string;
  gradeWeightId: string;
  weightName: string;
  weight: number;
  mapel: string;
  used: number;
};

export type WeightOption = { id: string; label: string };

export function AssessmentCatalogManager({
  items,
  weights,
  canManage,
  page,
  totalPages,
  pageSize,
  totalItems,
  query,
}: {
  items: AssessmentCatalogItem[];
  weights: WeightOption[];
  canManage: boolean;
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  query: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AssessmentCatalogItem | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<AssessmentCatalogItem | null>(null);
  const [isDeleting, startDelete] = useTransition();
  const [state, formAction, pending] = useActionState(saveAssessmentName, null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(
        editing
          ? "Nama penilaian berhasil diperbarui."
          : "Nama penilaian berhasil ditambahkan.",
      );
      setOpen(false);
      setEditing(null);
      router.refresh();
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function openAdd() {
    setEditing(null);
    setOpen(true);
  }

  function openEdit(item: AssessmentCatalogItem) {
    setEditing(item);
    setOpen(true);
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const item = deleteTarget;
    startDelete(async () => {
      const res = await deleteAssessmentName(item.id);
      setDeleteTarget(null);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Nama penilaian dihapus.");
        router.refresh();
      }
    });
  }

  const canAdd = canManage && weights.length > 0;

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Nama Penilaian</h2>
            <p className="text-xs text-muted-foreground">
              {canManage
                ? "Buat nama penilaian lalu hubungkan ke bobot nilainya. Contoh: Quiz 1 masuk ke bobot Quiz."
                : "Daftar nama penilaian yang sudah dibuat admin dan bobot nilainya."}
            </p>
          </div>
          {canManage && weights.length === 0 ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/grade-weights">Atur Bobot Nilai</Link>
            </Button>
          ) : canAdd ? (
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
                  Tambah Penilaian
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {editing ? "Edit Penilaian" : "Tambah Penilaian"}
                  </DialogTitle>
                  <DialogDescription>
                    Beri nama penilaian, lalu pilih bobot nilai tempat
                    penilaian ini masuk.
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
                    <Label htmlFor="assessment-name">Nama Penilaian</Label>
                    <Input
                      id="assessment-name"
                      name="name"
                      defaultValue={editing?.name ?? ""}
                      placeholder="Contoh: Quiz 1"
                      maxLength={80}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Nama ini yang akan muncul di pilihan jurnal.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="assessment-weight">Bobot Nilai</Label>
                    {editing && editing.used > 0 && (
                      <input
                        type="hidden"
                        name="gradeWeightId"
                        value={editing.gradeWeightId}
                      />
                    )}
                    <Select
                      name={
                        editing && editing.used > 0 ? undefined : "gradeWeightId"
                      }
                      defaultValue={editing?.gradeWeightId ?? weights[0]?.id}
                      disabled={Boolean(editing && editing.used > 0)}
                    >
                      <SelectTrigger id="assessment-weight" className="w-full">
                        <SelectValue placeholder="Pilih bobot nilai" />
                      </SelectTrigger>
                      <SelectContent>
                        {weights.map((weight) => (
                          <SelectItem key={weight.id} value={weight.id}>
                            {weight.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {editing && editing.used > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Bobot nilai tidak bisa dipindah karena penilaian ini
                        sudah dipakai di {editing.used} jurnal.
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Bobot menentukan persentase dan kelompok penilaian di
                        rekap nilai.
                      </p>
                    )}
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
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                      )}
                      Simpan
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          ) : null}
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama Penilaian</TableHead>
                <TableHead>Bobot Nilai</TableHead>
                <TableHead className="hidden sm:table-cell">Mapel</TableHead>
                <TableHead className="hidden text-right sm:table-cell">
                  Dipakai
                </TableHead>
                {canManage && (
                  <TableHead className="text-right">Aksi</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={canManage ? 5 : 4}
                    className="whitespace-normal p-0"
                  >
                    <Empty className="rounded-md border-0 py-8">
                      <EmptyHeader>
                        <EmptyTitle>Belum ada nama penilaian</EmptyTitle>
                        <EmptyDescription>
                          {canManage
                            ? "Tambahkan penilaian seperti Quiz 1, lalu pilih bobot nilainya. Setelah itu penilaian bisa dipilih saat mengisi jurnal."
                            : "Admin belum membuat nama penilaian untuk mapel ini."}
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {item.weightName} ({formatPercent(item.weight)})
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {item.mapel}
                    </TableCell>
                    <TableCell className="hidden text-right text-xs tabular-nums text-muted-foreground sm:table-cell">
                      {item.used > 0 ? `${item.used} jurnal` : "Belum dipakai"}
                    </TableCell>
                    {canManage && (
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
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {totalItems > 0 && (
          <ListPagination
            basePath="/assessments"
            itemLabel="nama penilaian"
            page={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            query={query}
          />
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(value) => {
          if (!value) setDeleteTarget(null);
        }}
        title="Hapus Nama Penilaian?"
        description={
          deleteTarget
            ? deleteTarget.used > 0
              ? `Penilaian "${deleteTarget.name}" masih dipakai di ${deleteTarget.used} jurnal, jadi belum bisa dihapus. Ganti penilaian di jurnal tersebut dulu.`
              : `Penilaian "${deleteTarget.name}" pada bobot ${deleteTarget.weightName} (${formatPercent(deleteTarget.weight)}) mapel ${deleteTarget.mapel} akan dihapus permanen.`
            : ""
        }
        pending={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
