"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteStudent,
  saveStudent,
  type StudentActionState,
} from "@/app/(app)/students/actions";
import { formatDateTimeID } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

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
          ? "Data siswa berhasil diperbarui."
          : "Data siswa berhasil ditambahkan.",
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
            {editing ? "Edit Siswa" : "Tambah Siswa"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Ubah data student."
              : "Tambahkan data siswa baru."}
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

export function StudentsManager({
  students,
  classes,
  totalItems,
  page,
  totalPages,
  pageSize,
  canManage = true,
}: {
  students: StudentItem[];
  classes: ClassOption[];
  totalItems: number;
  page: number;
  totalPages: number;
  pageSize: number;
  canManage?: boolean;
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
        toast.success("Data siswa dihapus.");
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
    router.push(`/students?page=${targetPage}`);
  }

  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Daftar Siswa</h2>
            <p className="text-xs text-muted-foreground">
              Total {totalItems} siswa · urut kelas lalu nama A–Z
            </p>
          </div>
          {canManage && (
            <Button onClick={openAdd}>
              <Plus className="size-4" aria-hidden="true" />
              Tambah Siswa
            </Button>
          )}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="h-9 pl-4">Siswa</TableHead>
              <TableHead className="hidden h-9 sm:table-cell">Gender</TableHead>
              <TableHead className="h-9">Kelas</TableHead>
              <TableHead className="hidden h-9 lg:table-cell">Dibuat</TableHead>
              <TableHead className="hidden h-9 lg:table-cell">
                Diperbarui
              </TableHead>
              {canManage && (
                <TableHead className="h-9 pr-4 text-right">Aksi</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={canManage ? 6 : 5} className="whitespace-normal p-0">
                  <Empty className="rounded-md border-0 py-10">
                    <EmptyHeader>
                      <EmptyTitle>Belum ada data siswa</EmptyTitle>
                      <EmptyDescription>
                        {canManage
                          ? "Klik “Tambah Siswa” untuk menambahkan data pertama."
                          : "Belum ada siswa terdaftar pada kelas ini."}
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell className="max-w-[220px] min-w-[110px] whitespace-normal py-2.5 pl-4 sm:min-w-[160px] sm:max-w-none">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-8 max-[359px]:hidden">
                        <AvatarFallback className="bg-table-header text-[11px] font-semibold text-table-header-foreground">
                          {getInitials(student.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-sm leading-snug font-medium">
                          {student.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          <span className="font-mono tabular-nums">
                            NIS {student.nis}
                          </span>
                          <span className="sm:hidden">
                            {" "}
                            ·{" "}
                            {student.gender === "L"
                              ? "Laki-laki"
                              : "Perempuan"}
                          </span>
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden py-2.5 sm:table-cell">
                    <Badge variant="secondary">
                      {student.gender === "L" ? "Laki-laki" : "Perempuan"}
                    </Badge>
                  </TableCell>
                  <TableCell className="py-2.5">
                    {student.classroomName ? (
                      <Badge
                        variant="outline"
                        className="border-transparent bg-table-header text-table-header-foreground"
                      >
                        {student.classroomName}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden py-2.5 whitespace-nowrap text-muted-foreground lg:table-cell">
                    {formatDateTimeID(student.createdAt)}
                  </TableCell>
                  <TableCell className="hidden py-2.5 whitespace-nowrap text-muted-foreground lg:table-cell">
                    {formatDateTimeID(student.updatedAt)}
                  </TableCell>
                  {canManage && (
                    <TableCell className="py-2.5 pr-4 text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Edit siswa ${student.name}`}
                        title="Edit"
                        onClick={() => openEdit(student)}
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Hapus siswa ${student.name}`}
                        title="Hapus"
                        onClick={() => setDeleteTarget(student)}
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

      {totalItems > 0 && (
        <div className="flex flex-col gap-3 border-t border-foreground/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Menampilkan <span className="font-medium text-foreground">{firstItem}–{lastItem}</span> dari{" "}
            <span className="font-medium text-foreground">{totalItems}</span> siswa
          </p>
          <Pagination className="mx-0 w-auto justify-start sm:justify-end">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href={page > 1 ? `/students?page=${page - 1}` : "#"}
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
                      href={`/students?page=${item}`}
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
                  href={page < totalPages ? `/students?page=${page + 1}` : "#"}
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
        title="Hapus Siswa?"
        description={
          deleteTarget
            ? `Data siswa "${deleteTarget.name}" (NIS ${deleteTarget.nis}) akan dihapus permanen dan tidak dapat dikembalikan.`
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
