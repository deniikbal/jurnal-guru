"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type ListActionState = { ok?: boolean; error?: string } | null;

export type SimpleListItem = { id: string; value: string };

export function SimpleListManager({
  items,
  itemLabel,
  columnLabel,
  fieldName,
  fieldLabel,
  placeholder,
  addLabel,
  saveAction,
  deleteAction,
}: {
  items: SimpleListItem[];
  itemLabel: string;
  columnLabel: string;
  fieldName: "classroom" | "mapel";
  fieldLabel: string;
  placeholder: string;
  addLabel: string;
  saveAction: (
    prev: ListActionState,
    formData: FormData,
  ) => Promise<ListActionState>;
  deleteAction: (id: string) => Promise<{ ok?: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SimpleListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SimpleListItem | null>(
    null,
  );
  const [isDeleting, startDelete] = useTransition();
  const [state, formAction, pending] = useActionState(saveAction, null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(
        editing
          ? `${itemLabel} berhasil diperbarui.`
          : `${itemLabel} berhasil ditambahkan.`,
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

  function openEdit(item: SimpleListItem) {
    setEditing(item);
    setOpen(true);
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const item = deleteTarget;
    startDelete(async () => {
      const res = await deleteAction(item.id);
      setDeleteTarget(null);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(`${itemLabel} dihapus.`);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Total {items.length} {itemLabel.toLowerCase()}
        </p>
        <Dialog
          open={open}
          onOpenChange={(value) => {
            setOpen(value);
            if (!value) setEditing(null);
          }}
        >
          <DialogTrigger asChild>
            <Button onClick={openAdd}>
              <Plus className="size-4" />
              {addLabel}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editing ? `Edit ${itemLabel}` : addLabel}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? `Ubah data ${itemLabel.toLowerCase()}.`
                  : `Tambahkan ${itemLabel.toLowerCase()} baru.`}
              </DialogDescription>
            </DialogHeader>
            <form
              action={formAction}
              key={editing ? `edit-${editing.id}` : "add"}
              className="space-y-4"
            >
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <div className="space-y-2">
                <Label htmlFor="value">{fieldLabel}</Label>
                <Input
                  id="value"
                  name={fieldName}
                  defaultValue={editing?.value ?? ""}
                  placeholder={placeholder}
                  maxLength={100}
                  required
                />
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
                  {pending && <Loader2 className="size-4 animate-spin" />}
                  Simpan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {items.length === 0 ? (
        <div className="rounded-md border border-foreground/30 bg-card p-8 text-center">
          <p className="font-medium">Belum ada {itemLabel.toLowerCase()}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Klik &ldquo;{addLabel}&rdquo; untuk menambahkan data pertama.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{columnLabel}</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.value}</TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Edit ${itemLabel.toLowerCase()}`}
                      title="Edit"
                      onClick={() => openEdit(item)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Hapus ${itemLabel.toLowerCase()}`}
                      title="Hapus"
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(value) => {
          if (!value) setDeleteTarget(null);
        }}
        title={`Hapus ${itemLabel}?`}
        description={
          deleteTarget
            ? `${itemLabel} "${deleteTarget.value}" akan dihapus permanen dan tidak dapat dikembalikan.`
            : ""
        }
        pending={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
