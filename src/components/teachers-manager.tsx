"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, Plus, Power } from "lucide-react";
import { toast } from "sonner";
import {
  createTeacher,
  resetTeacherPassword,
  toggleTeacherActive,
  type TeacherActionState,
} from "@/app/(app)/teachers/actions";
import { formatDateTimeID } from "@/lib/format";
import { ListPagination } from "@/components/list-pagination";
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
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export type TeacherItem = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
};

const initialState: TeacherActionState = null;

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

function AddTeacherDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    createTeacher,
    initialState,
  );

  useEffect(() => {
    if (state?.ok) {
      toast.success("Akun guru berhasil dibuat.");
      setOpen(false);
      router.refresh();
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" aria-hidden="true" />
          Tambah Guru
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tambah Guru</DialogTitle>
          <DialogDescription>
            Buat akun untuk guru. Guru bisa langsung login memakai email dan
            password ini.
          </DialogDescription>
        </DialogHeader>
        <form
          action={formAction}
          key={open ? "open" : "closed"}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="name">Nama lengkap</Label>
            <Input
              id="name"
              name="name"
              placeholder="Contoh: Siti Aminah"
              maxLength={100}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="guru@sekolah.id"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password awal</Label>
            <Input
              id="password"
              name="password"
              type="password"
              minLength={6}
              placeholder="Minimal 6 karakter"
              autoComplete="new-password"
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
  );
}

function ResetPasswordDialog({
  teacher,
  onClose,
}: {
  teacher: TeacherItem;
  onClose: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    resetTeacherPassword,
    initialState,
  );

  useEffect(() => {
    if (state?.ok) {
      toast.success(`Password ${teacher.name} berhasil direset.`);
      onClose();
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reset Password</DialogTitle>
          <DialogDescription>
            Atur password baru untuk {teacher.name} ({teacher.email}).
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={teacher.id} />
          <div className="space-y-2">
            <Label htmlFor="newPassword">Password baru</Label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              minLength={6}
              placeholder="Minimal 6 karakter"
              autoComplete="new-password"
              required
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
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

export function TeachersManager({
  teachers,
  totalItems,
  page,
  totalPages,
  pageSize,
}: {
  teachers: TeacherItem[];
  totalItems: number;
  page: number;
  totalPages: number;
  pageSize: number;
}) {
  const router = useRouter();
  const [resetTarget, setResetTarget] = useState<TeacherItem | null>(null);
  const [toggleTarget, setToggleTarget] = useState<TeacherItem | null>(null);
  const [isToggling, startTransition] = useTransition();

  function performToggle(teacher: TeacherItem) {
    startTransition(async () => {
      const res = await toggleTeacherActive(teacher.id);
      setToggleTarget(null);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          teacher.isActive ? "Akun dinonaktifkan." : "Akun diaktifkan.",
        );
        router.refresh();
      }
    });
  }

  function handleToggle(teacher: TeacherItem) {
    if (teacher.isActive) {
      setToggleTarget(teacher);
    } else {
      performToggle(teacher);
    }
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-md border border-foreground/30 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/25 bg-muted px-4 py-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold">Daftar Guru</h2>
            <p className="text-xs text-muted-foreground">
              Total {totalItems} guru · urut nama A–Z
            </p>
          </div>
          <AddTeacherDialog />
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="h-9 pl-4">Guru</TableHead>
              <TableHead className="hidden h-9 sm:table-cell">Email</TableHead>
              <TableHead className="h-9">Status</TableHead>
              <TableHead className="hidden h-9 lg:table-cell">Dibuat</TableHead>
              <TableHead className="h-9 pr-4 text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {teachers.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="whitespace-normal p-0">
                  <Empty className="rounded-md border-0 py-10">
                    <EmptyHeader>
                      <EmptyTitle>Belum ada akun guru</EmptyTitle>
                      <EmptyDescription>
                        Klik &ldquo;Tambah Guru&rdquo; untuk membuat akun
                        pertama.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              teachers.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="max-w-[220px] min-w-[110px] whitespace-normal py-2.5 pl-4 sm:max-w-none sm:min-w-[160px]">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-8 max-[359px]:hidden">
                        <AvatarFallback className="bg-table-header text-[11px] font-semibold text-table-header-foreground">
                          {getInitials(t.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-sm leading-snug font-medium">
                          {t.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground sm:hidden">
                          {t.email}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden max-w-[240px] truncate py-2.5 sm:table-cell">
                    <span title={t.email}>{t.email}</span>
                  </TableCell>
                  <TableCell className="py-2.5">
                    <Badge variant={t.isActive ? "secondary" : "outline"}>
                      {t.isActive ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden py-2.5 whitespace-nowrap text-muted-foreground lg:table-cell">
                    {formatDateTimeID(t.createdAt)}
                  </TableCell>
                  <TableCell className="py-2.5 pr-4 text-right whitespace-nowrap">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Reset password ${t.name}`}
                      title="Reset password"
                      onClick={() => setResetTarget(t)}
                    >
                      <KeyRound className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={
                        t.isActive
                          ? `Nonaktifkan akun ${t.name}`
                          : `Aktifkan akun ${t.name}`
                      }
                      title={
                        t.isActive ? "Nonaktifkan akun" : "Aktifkan akun"
                      }
                      disabled={isToggling}
                      onClick={() => handleToggle(t)}
                    >
                      {isToggling && toggleTarget?.id === t.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Power className="size-4" aria-hidden="true" />
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {totalItems > 0 && (
          <ListPagination
            basePath="/teachers"
            itemLabel="guru"
            page={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            query=""
          />
        )}
      </div>

      {resetTarget && (
        <ResetPasswordDialog
          teacher={resetTarget}
          onClose={() => setResetTarget(null)}
        />
      )}

      <ConfirmDialog
        open={toggleTarget !== null}
        onOpenChange={(value) => {
          if (!value) setToggleTarget(null);
        }}
        title="Nonaktifkan Akun Guru?"
        description={
          toggleTarget
            ? `Akun ${toggleTarget.name} akan dinonaktifkan dan guru tidak akan bisa login sampai akun diaktifkan kembali.`
            : ""
        }
        confirmLabel="Nonaktifkan"
        pending={isToggling}
        onConfirm={() => toggleTarget && performToggle(toggleTarget)}
      />
    </div>
  );
}
