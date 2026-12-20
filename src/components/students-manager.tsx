"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Pencil,
  Plus,
  Trash2,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteStudent,
  saveStudent,
  type StudentActionState,
} from "@/app/(app)/students/actions";
import { formatDateTimeID } from "@/lib/format";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export type ClassOption = { id: string; classroom: string };

export type StudentItem = {
  id: string;
  name: string;
  gender: "L" | "P";
  nis: string;
  classroomId: string | null;
  classroomName: string | null;
  createdAt: string;
  updatedAt: string;
};

const initialState: StudentActionState = null;

function StudentDialog({
  editing,
  open,
  onOpenChange,
  classes,
}: {
  editing: StudentItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classes: ClassOption[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    saveStudent,
    initialState,
  );

  useEffect(() => {
    if (state?.ok) {
      toast.success(
        editing
          ? "Data student berhasil diperbarui."
          : "Data student berhasil ditambahkan.",
      );
      onOpenChange(false);
      router.refresh();
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit Student" : "Tambah Student"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Ubah data student."
              : "Tambahkan data student baru."}
          </DialogDescription>
        </DialogHeader>
        <form
          action={formAction}
          key={editing ? `edit-${editing.id}` : "add"}
          className="space-y-4"
        >
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="space-y-2">
            <Label htmlFor="name">Nama</Label>
            <Input
              id="name"
              name="name"
              defaultValue={editing?.name ?? ""}
              placeholder="Contoh: Ahmad Rizki"
              maxLength={100}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="gender">Gender</Label>
              <Select
                name="gender"
                defaultValue={editing?.gender ?? "L"}
                required
              >
                <SelectTrigger id="gender" className="w-full">
                  <SelectValue placeholder="Pilih gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="L">Laki-laki</SelectItem>
                  <SelectItem value="P">Perempuan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="nis">NIS</Label>
              <Input
                id="nis"
                name="nis"
                defaultValue={editing?.nis ?? ""}
                placeholder="Contoh: 2024001"
                maxLength={30}
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="classroomId">Kelas</Label>
            <Select
              name="classroomId"
              defaultValue={editing?.classroomId ?? undefined}
              required
            >
              <SelectTrigger id="classroomId" className="w-full">
                <SelectValue placeholder="Pilih kelas" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.classroom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {classes.length === 0 && (
              <p className="text-xs text-destructive">
                Belum ada kelas. Tambahkan dulu di menu Kelas.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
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
  );
}

export function StudentsManager({
  students,
  classes,
}: {
  students: StudentItem[];
  classes: ClassOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StudentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentItem | null>(null);
  const [isDeleting, startTransition] = useTransition();

  function openAdd() {
    setEditing(null);
    setOpen(true);
  }

  function openEdit(student: StudentItem) {
    setEditing(student);
    setOpen(true);
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const student = deleteTarget;
    startTransition(async () => {
      const res = await deleteStudent(student.id);
      setDeleteTarget(null);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Data student dihapus.");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Total {students.length} student
        </p>
        <Button onClick={openAdd}>
          <Plus className="size-4" />
          Tambah Student
        </Button>
      </div>

      
        <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Gender</TableHead>
                <TableHead>NIS</TableHead>
                <TableHead>Kelas</TableHead>
                <TableHead>Dibuat</TableHead>
                <TableHead>Diperbarui</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
{students.length === 0 ? (
<TableRow className="hover:bg-transparent">
  <TableCell colSpan={7} className="whitespace-normal p-0">
    <Empty className="rounded-md border-0 py-8">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UsersRound aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Belum ada data student</EmptyTitle>
        <EmptyDescription>Klik &ldquo;Tambah Student&rdquo; untuk menambahkan data pertama.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  </TableCell>
</TableRow>
) : (
students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell className="font-medium">{student.name}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {student.gender === "L" ? "Laki-laki" : "Perempuan"}
                    </Badge>
                  </TableCell>
                  <TableCell>{student.nis}</TableCell>
                  <TableCell>
                    {student.classroomName ?? (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatDateTimeID(student.createdAt)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatDateTimeID(student.updatedAt)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Edit student"
                      title="Edit"
                      onClick={() => openEdit(student)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Hapus student"
                      title="Hapus"
                      onClick={() => setDeleteTarget(student)}
                    >
                      <Trash2 className="size-4" />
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
        title="Hapus Student?"
        description={
          deleteTarget
            ? `Data student "${deleteTarget.name}" (NIS ${deleteTarget.nis}) akan dihapus permanen dan tidak dapat dikembalikan.`
            : ""
        }
        pending={isDeleting}
        onConfirm={handleConfirmDelete}
      />

      <StudentDialog
        editing={editing}
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value) setEditing(null);
        }}
        classes={classes}
      />
    </div>
  );
}
