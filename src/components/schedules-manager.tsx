"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteSchedule,
  saveSchedule,
  type ScheduleActionState,
} from "@/app/(app)/schedules/actions";
import { formatTime } from "@/lib/format";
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

export type ScheduleDay =
  | "Senin"
  | "Selasa"
  | "Rabu"
  | "Kamis"
  | "Jumat"
  | "Sabtu"
  | "Minggu";

export type ScheduleOption = { id: string; label: string };

export type ScheduleItem = {
  id: string;
  hari: ScheduleDay;
  jamKe: number;
  jamMulai: string;
  jamSelesai: string;
  mapelId: string;
  mapel: string;
  classroomId: string;
  classroom: string;
  teacherId: string | null;
  teacherName: string | null;
};

const DAYS: ScheduleDay[] = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

const JAM_KE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const initialState: ScheduleActionState = null;

function ScheduleDialog({
  editing,
  open,
  onOpenChange,
  subjects,
  classes,
  teachers,
}: {
  editing: ScheduleItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjects: ScheduleOption[];
  classes: ScheduleOption[];
  teachers: ScheduleOption[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    saveSchedule,
    initialState,
  );

  useEffect(() => {
    if (state?.ok) {
      toast.success(
        editing
          ? "Jadwal berhasil diperbarui."
          : "Jadwal berhasil ditambahkan.",
      );
      onOpenChange(false);
      router.refresh();
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const missingMaster = subjects.length === 0 || classes.length === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit Jadwal" : "Tambah Jadwal"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Ubah data jadwal pembelajaran."
              : "Tambahkan jadwal pembelajaran baru."}
          </DialogDescription>
        </DialogHeader>
        <form
          action={formAction}
          key={editing ? `edit-${editing.id}` : "add"}
          className="space-y-4"
        >
          {editing && <input type="hidden" name="id" value={editing.id} />}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="hari">Hari</Label>
              <Select name="hari" defaultValue={editing?.hari ?? "Senin"} required>
                <SelectTrigger id="hari" className="w-full">
                  <SelectValue placeholder="Pilih hari" />
                </SelectTrigger>
                <SelectContent>
                  {DAYS.map((day) => (
                    <SelectItem key={day} value={day}>
                      {day}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="jamKe">Jam ke</Label>
              <Select
                name="jamKe"
                defaultValue={String(editing?.jamKe ?? 1)}
                required
              >
                <SelectTrigger id="jamKe" className="w-full">
                  <SelectValue placeholder="Pilih jam ke" />
                </SelectTrigger>
                <SelectContent>
                  {JAM_KE.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      Jam ke-{n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="jamMulai">Jam mulai</Label>
              <Input
                id="jamMulai"
                name="jamMulai"
                type="time"
                defaultValue={editing ? formatTime(editing.jamMulai) : "07:00"}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="jamSelesai">Jam selesai</Label>
              <Input
                id="jamSelesai"
                name="jamSelesai"
                type="time"
                defaultValue={
                  editing ? formatTime(editing.jamSelesai) : "08:30"
                }
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="mapelId">Mata Pelajaran</Label>
              <Select
                name="mapelId"
                defaultValue={editing?.mapelId ?? undefined}
                required
              >
                <SelectTrigger id="mapelId" className="w-full">
                  <SelectValue placeholder="Pilih mapel" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="teacherId">Guru (opsional)</Label>
            <Select
              name="teacherId"
              defaultValue={editing?.teacherId ?? "none"}
            >
              <SelectTrigger id="teacherId" className="w-full">
                <SelectValue placeholder="Tanpa guru" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Tanpa guru</SelectItem>
                {teachers.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {teachers.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Belum ada akun guru. Tambahkan guru di menu Guru jika ingin
                menugaskan pengajar.
              </p>
            )}
          </div>

          {missingMaster && (
            <p className="text-xs text-destructive">
              Mapel dan Kelas wajib tersedia. Tambahkan dulu di menu Mapel /
              Kelas.
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={pending || missingMaster}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SchedulesManager({
  rows,
  subjects,
  classes,
  teachers,
  canManage,
}: {
  rows: ScheduleItem[];
  subjects: ScheduleOption[];
  classes: ScheduleOption[];
  teachers: ScheduleOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScheduleItem | null>(null);
  const [isDeleting, startTransition] = useTransition();

  function openAdd() {
    setEditing(null);
    setOpen(true);
  }

  function openEdit(item: ScheduleItem) {
    setEditing(item);
    setOpen(true);
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const item = deleteTarget;
    startTransition(async () => {
      const res = await deleteSchedule(item.id);
      setDeleteTarget(null);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Jadwal dihapus.");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Total {rows.length} jadwal
          </p>
          <Button onClick={openAdd}>
            <Plus className="size-4" />
            Tambah Jadwal
          </Button>
        </div>
      )}

      
        <div className="overflow-x-auto max-h-[70vh] overflow-y-auto rounded-md border border-foreground/30 bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Hari</TableHead>
                <TableHead>Jam ke</TableHead>
                <TableHead>Jam</TableHead>
                <TableHead>Mata Pelajaran</TableHead>
                <TableHead>Kelas</TableHead>
                <TableHead>Guru</TableHead>
                {canManage && <TableHead className="text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
{rows.length === 0 ? (
<TableRow className="hover:bg-transparent">
  <TableCell colSpan={7} className="whitespace-normal p-0">
    <Empty className="rounded-md border-0 py-8">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CalendarDays aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>Belum ada jadwal</EmptyTitle>
        <EmptyDescription>{canManage ? "Klik \u201cTambah Jadwal\u201d untuk menambahkan jadwal pertama." : "Belum ada jadwal yang ditugaskan untuk Anda."}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  </TableCell>
</TableRow>
) : (
rows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.hari}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{item.jamKe}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatTime(item.jamMulai)} – {formatTime(item.jamSelesai)}
                  </TableCell>
                  <TableCell>{item.mapel}</TableCell>
                  <TableCell>{item.classroom}</TableCell>
                  <TableCell>
                    {item.teacherName ?? (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  {canManage && (
                    <TableCell className="whitespace-nowrap text-right">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Edit jadwal"
                        title="Edit"
                        onClick={() => openEdit(item)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Hapus jadwal"
                        title="Hapus"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
)}
</TableBody>
          </Table>
        </div>
      

      {canManage && (
        <>
          <ConfirmDialog
            open={deleteTarget !== null}
            onOpenChange={(value) => {
              if (!value) setDeleteTarget(null);
            }}
            title="Hapus Jadwal?"
            description={
              deleteTarget
                ? `Jadwal ${deleteTarget.hari} jam ke-${deleteTarget.jamKe} (${deleteTarget.mapel}, ${deleteTarget.classroom}) akan dihapus permanen.`
                : ""
            }
            pending={isDeleting}
            onConfirm={handleConfirmDelete}
          />
          <ScheduleDialog
            editing={editing}
            open={open}
            onOpenChange={(value) => {
              setOpen(value);
              if (!value) setEditing(null);
            }}
            subjects={subjects}
            classes={classes}
            teachers={teachers}
          />
        </>
      )}
    </div>
  );
}
