"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export type ClassActionState = { ok?: boolean; error?: string } | null;

export type ClassStudentItem = { id: string; name: string; nis: string };

export type ClassItem = {
  id: string;
  classroom: string;
  teacherId: string;
  teacherName: string | null;
  students: ClassStudentItem[];
};

export type ClassTeacherOption = {
  id: string;
  name: string;
  isActive: boolean;
};

function getPageNumbers(
  currentPage: number,
  totalPages: number,
): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  if (currentPage > 3) pages.push("ellipsis");
  for (
    let p = Math.max(2, currentPage - 1);
    p <= Math.min(totalPages - 1, currentPage + 1);
    p += 1
  ) {
    pages.push(p);
  }
  if (currentPage < totalPages - 2) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

export function ClassesManager({
  items,
  teachers,
  totalItems,
  page,
  totalPages,
  pageSize,
  saveAction,
  deleteAction,
  extraActions,
}: {
  items: ClassItem[];
  teachers: ClassTeacherOption[];
  totalItems: number;
  page: number;
  totalPages: number;
  pageSize: number;
  saveAction: (
    prev: ClassActionState,
    formData: FormData,
  ) => Promise<ClassActionState>;
  deleteAction: (id: string) => Promise<{ ok?: boolean; error?: string }>;
  extraActions?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ClassItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassItem | null>(null);
  const [studentsTarget, setStudentsTarget] = useState<ClassItem | null>(
    null,
  );
  const [isDeleting, startDelete] = useTransition();
  const [state, formAction, pending] = useActionState(saveAction, null);

  useEffect(() => {
    if (state?.ok) {
      toast.success(
        editing
          ? "Kelas berhasil diperbarui."
          : "Kelas berhasil ditambahkan.",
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

  function openEdit(item: ClassItem) {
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
        toast.success("Kelas dihapus.");
        router.refresh();
      }
    });
  }

  function goToPage(
    event: React.MouseEvent<HTMLAnchorElement>,
    targetPage: number,
  ) {
    event.preventDefault();
    if (targetPage < 1 || targetPage > totalPages || targetPage === page) {
      return;
    }
    router.push(`/classes?page=${targetPage}`);
  }

  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Total {totalItems} kelas
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {extraActions}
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
                Tambah Kelas
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>
                  {editing ? "Edit Kelas" : "Tambah Kelas"}
                </DialogTitle>
                <DialogDescription>
                  {editing
                    ? "Ubah data kelas dan wali kelas."
                    : "Tambahkan kelas baru beserta wali kelasnya."}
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
                  <Label htmlFor="classroom">Nama Kelas</Label>
                  <Input
                    id="classroom"
                    name="classroom"
                    defaultValue={editing?.classroom ?? ""}
                    placeholder="Contoh: VII A"
                    maxLength={100}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="teacherId">Wali Kelas</Label>
                  <Select
                    key={editing?.id ?? "new"}
                    name="teacherId"
                    defaultValue={editing?.teacherId || "none"}
                  >
                    <SelectTrigger id="teacherId" className="w-full">
                      <SelectValue placeholder="Pilih wali kelas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        Belum ditentukan
                      </SelectItem>
                      {teachers.map((teacher) => (
                        <SelectItem
                          key={teacher.id}
                          value={teacher.id}
                          disabled={
                            !teacher.isActive &&
                            teacher.id !== editing?.teacherId
                          }
                        >
                          {teacher.name}
                          {!teacher.isActive ? " (nonaktif)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border border-foreground/30 bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kelas</TableHead>
              <TableHead>Wali Kelas</TableHead>
              <TableHead>Jumlah</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={4} className="whitespace-normal p-0">
                  <Empty className="rounded-md border-0 py-8">
                    <EmptyHeader>
                      <EmptyTitle>Belum ada kelas</EmptyTitle>
                      <EmptyDescription>
                        Klik &ldquo;Tambah Kelas&rdquo; atau &ldquo;Import
                        Excel&rdquo; untuk menambahkan data pertama.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    {item.classroom}
                  </TableCell>
                  <TableCell>
                    {item.teacherName ?? (
                      <span className="text-muted-foreground">
                        Belum ditentukan
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      className="tabular-nums"
                      aria-label={`Lihat ${item.students.length} siswa kelas ${item.classroom}`}
                      onClick={() => setStudentsTarget(item)}
                    >
                      <Users className="size-4" aria-hidden="true" />
                      {item.students.length} siswa
                    </Button>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Edit kelas ${item.classroom}`}
                      title="Edit"
                      onClick={() => openEdit(item)}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Hapus kelas ${item.classroom}`}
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

      {totalItems > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Menampilkan {firstItem}–{lastItem} dari {totalItems} kelas
          </p>
          <Pagination className="mx-0 w-auto justify-start sm:justify-end">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href={page > 1 ? `/classes?page=${page - 1}` : "#"}
                  text="Sebelumnya"
                  aria-label="Halaman sebelumnya"
                  aria-disabled={page <= 1}
                  tabIndex={page <= 1 ? -1 : 0}
                  className={cn(
                    "min-w-11",
                    page <= 1 && "pointer-events-none opacity-50",
                  )}
                  onClick={(event) => goToPage(event, page - 1)}
                />
              </PaginationItem>
              {getPageNumbers(page, totalPages).map((item, index) =>
                item === "ellipsis" ? (
                  <PaginationItem key={`ellipsis-${index}`}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={item}>
                    <PaginationLink
                      href={`/classes?page=${item}`}
                      isActive={item === page}
                      aria-label={`Halaman ${item}`}
                      onClick={(event) => goToPage(event, item)}
                    >
                      {item}
                    </PaginationLink>
                  </PaginationItem>
                ),
              )}
              <PaginationItem>
                <PaginationNext
                  href={page < totalPages ? `/classes?page=${page + 1}` : "#"}
                  text="Berikutnya"
                  aria-label="Halaman berikutnya"
                  aria-disabled={page >= totalPages}
                  tabIndex={page >= totalPages ? -1 : 0}
                  className={cn(
                    "min-w-11",
                    page >= totalPages && "pointer-events-none opacity-50",
                  )}
                  onClick={(event) => goToPage(event, page + 1)}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(value) => {
          if (!value) setDeleteTarget(null);
        }}
        title="Hapus Kelas?"
        description={
          deleteTarget
            ? `Kelas "${deleteTarget.classroom}" akan dihapus permanen dan tidak dapat dikembalikan.`
            : ""
        }
        pending={isDeleting}
        onConfirm={handleConfirmDelete}
      />

      <AlertDialog
        open={studentsTarget !== null}
        onOpenChange={(value) => {
          if (!value) setStudentsTarget(null);
        }}
      >
        <AlertDialogContent
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
          style={{ maxWidth: "min(28rem, calc(100vw - 2rem))" }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              Siswa Kelas {studentsTarget?.classroom ?? ""}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {studentsTarget
                ? `${studentsTarget.students.length} siswa terdaftar di kelas ini.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {studentsTarget && studentsTarget.students.length === 0 ? (
            <p className="rounded-md border border-foreground/30 bg-card p-4 text-center text-xs text-muted-foreground">
              Belum ada siswa di kelas ini.
            </p>
          ) : (
            <ul className="max-h-64 space-y-1.5 overflow-y-auto">
              {studentsTarget?.students.map((student, index) => (
                <li
                  key={student.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-foreground/30 bg-card px-3 py-2"
                >
                  <span className="min-w-0 truncate text-sm">
                    <span className="mr-2 text-xs tabular-nums text-muted-foreground">
                      {index + 1}.
                    </span>
                    <span className="font-medium">{student.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                    {student.nis}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Tutup</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
