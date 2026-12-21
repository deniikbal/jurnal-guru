"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, School, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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

function getInitials(name: string) {
  const parts = name
    .replace(/[^\p{L}\s.]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}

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
      <div className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Daftar Kelas</h2>
            <p className="text-xs text-muted-foreground">
              Total {totalItems} kelas · urut nama kelas
            </p>
          </div>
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

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="h-9 pl-4">Kelas</TableHead>
              <TableHead className="hidden h-9 md:table-cell">
                Wali Kelas
              </TableHead>
              <TableHead className="h-9 px-1 sm:px-2">Jumlah</TableHead>
              <TableHead className="h-9 pr-2 text-right sm:pr-4">
                Aksi
              </TableHead>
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
                  <TableCell className="py-2.5 pl-4 whitespace-normal">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-table-header text-table-header-foreground max-[359px]:hidden">
                        <School className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm leading-snug font-medium">
                          {item.classroom}
                        </p>
                        <p className="text-[11px] text-muted-foreground md:hidden">
                          Wali: {item.teacherName ?? "Belum ditentukan"}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden py-2.5 md:table-cell">
                    {item.teacherName ? (
                      <div className="flex items-center gap-2">
                        <Avatar className="size-7">
                          <AvatarFallback className="bg-table-header text-[10px] font-semibold text-table-header-foreground">
                            {getInitials(item.teacherName)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm">{item.teacherName}</span>
                      </div>
                    ) : (
                      <Badge
                        variant="outline"
                        className="font-normal text-muted-foreground"
                      >
                        Belum ditentukan
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="px-1 py-2.5 sm:px-2">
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
                  <TableCell className="py-2.5 pr-2 whitespace-nowrap text-right sm:pr-4">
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

      {totalItems > 0 && (
        <div className="flex flex-col gap-3 border-t border-foreground/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Menampilkan{" "}
            <span className="font-medium text-foreground">
              {firstItem}–{lastItem}
            </span>{" "}
            dari{" "}
            <span className="font-medium text-foreground">{totalItems}</span>{" "}
            kelas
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
      </div>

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
                  className="flex items-center justify-between gap-2 rounded-md border border-foreground/30 bg-card px-3 py-2"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-4 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                      {index + 1}
                    </span>
                    <Avatar className="size-7 shrink-0">
                      <AvatarFallback className="bg-table-header text-[10px] font-semibold text-table-header-foreground">
                        {getInitials(student.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 truncate text-sm font-medium">
                      {student.name}
                    </span>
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
