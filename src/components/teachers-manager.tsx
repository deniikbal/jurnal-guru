"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  Loader2,
  Plus,
  Power,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  createTeacher,
  resetTeacherPassword,
  toggleTeacherActive,
  type TeacherActionState,
} from "@/app/(app)/teachers/actions";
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
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export type TeacherItem = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
};

const initialState: TeacherActionState = null;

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
          <Plus className="size-4" />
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

export function TeachersManager({ teachers }: { teachers: TeacherItem[] }) {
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
      <div className="flex justify-end">
        <AddTeacherDialog />
      </div>

      
        <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
{teachers.length === 0 ? (
<TableRow className="hover:bg-transparent">
  <TableCell colSpan={4} className="whitespace-normal p-0">
    <Empty className="rounded-md border-0 py-8">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Users aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Belum ada akun guru</EmptyTitle>
        <EmptyDescription>Klik &ldquo;Tambah Guru&rdquo; untuk membuat akun pertama.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  </TableCell>
</TableRow>
) : (
teachers.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell>{t.email}</TableCell>
                  <TableCell>
                    <Badge variant={t.isActive ? "secondary" : "outline"}>
                      {t.isActive ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Reset password"
                      title="Reset password"
                      onClick={() => setResetTarget(t)}
                    >
                      <KeyRound className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={
                        t.isActive ? "Nonaktifkan akun" : "Aktifkan akun"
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
                        <Power className="size-4" />
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
)}
</TableBody>
          </Table>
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
