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
  prefill,
  open,
  onOpenChange,
  subjects,
  classes,
  teachers,
}: {
  editing: ScheduleItem | null;
  prefill: { hari: ScheduleDay; jamKe: number } | null;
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
              : prefill
                ? `Tambah jadwal untuk hari ${prefill.hari} jam ke-${prefill.jamKe}.`
                : "Tambahkan jadwal pembelajaran baru."}
          </DialogDescription>
        </DialogHeader>
        <form
          action={formAction}
          key={editing ? `edit-${editing.id}` : `add-${prefill?.hari ?? ""}-${prefill?.jamKe ?? ""}`}
          className="space-y-4"
        >
          {editing && <input type="hidden" name="id" value={editing.id} />}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="hari">Hari</Label>
              <Select
                name="hari"
                defaultValue={editing?.hari ?? prefill?.hari ?? "Senin"}
                required
              >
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
                defaultValue={String(editing?.jamKe ?? prefill?.jamKe ?? 1)}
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
              {pending && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ScheduleCard({
  item,
  canManage,
  showJam = false,
  onEdit,
  onDelete,
}: {
  item: ScheduleItem;
  canManage: boolean;
  showJam?: boolean;
  onEdit: (item: ScheduleItem) => void;
  onDelete: (item: ScheduleItem) => void;
}) {
  return (
    <div className="rounded-md border border-foreground/30 bg-card p-2">
      <p className="text-xs leading-snug font-semibold" title={item.mapel}>
        {item.mapel}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        {showJam && (
          <Badge variant="outline">Jam ke-{item.jamKe}</Badge>
        )}
        <Badge variant="secondary">{item.classroom}</Badge>
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {formatTime(item.jamMulai)}–{formatTime(item.jamSelesai)}
        </span>
      </div>
      <p
        className="mt-1 truncate text-[11px] text-muted-foreground"
        title={item.teacherName ?? "Belum ada guru"}
      >
        {item.teacherName ?? "Belum ada guru"}
      </p>
      {canManage && (
        <div className="mt-1 flex justify-end gap-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Edit jadwal ${item.mapel} ${item.classroom} ${item.hari} jam ke-${item.jamKe}`}
            title="Edit jadwal"
            onClick={() => onEdit(item)}
          >
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Hapus jadwal ${item.mapel} ${item.classroom} ${item.hari} jam ke-${item.jamKe}`}
            title="Hapus jadwal"
            onClick={() => onDelete(item)}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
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
  const [prefill, setPrefill] = useState<{
    hari: ScheduleDay;
    jamKe: number;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScheduleItem | null>(null);
  const [isDeleting, startTransition] = useTransition();

  function openAdd(cell?: { hari: ScheduleDay; jamKe: number }) {
    setEditing(null);
    setPrefill(cell ?? null);
    setOpen(true);
  }

  function openEdit(item: ScheduleItem) {
    setEditing(item);
    setPrefill(null);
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

  const byCell = new Map<string, ScheduleItem[]>();
  for (const item of rows) {
    const key = `${item.hari}|${item.jamKe}`;
    const list = byCell.get(key) ?? [];
    list.push(item);
    byCell.set(key, list);
  }
  const dayCounts = new Map<ScheduleDay, number>();
  for (const day of DAYS) {
    dayCounts.set(
      day,
      rows.filter((item) => item.hari === day).length,
    );
  }
  const activeDays = DAYS.filter((day) => (dayCounts.get(day) ?? 0) > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {rows.length} jadwal
          {rows.length > 0
            ? ` • ${activeDays.length} hari aktif`
            : ""}
        </p>
        {canManage && (
          <Button onClick={() => openAdd()}>
            <Plus className="size-4" aria-hidden="true" />
            Tambah Jadwal
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-md border border-foreground/30 bg-card">
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CalendarDays aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Belum ada jadwal</EmptyTitle>
              <EmptyDescription>
                {canManage
                  ? "Klik “Tambah Jadwal”, atau klik salah satu sel kosong di jadwal mingguan untuk langsung mengisi hari dan jam tersebut."
                  : "Belum ada jadwal yang ditugaskan untuk Anda."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      ) : (
        <>
          {/* Tampilan timetable untuk layar sedang ke atas */}
          <div className="hidden overflow-x-auto max-h-[75vh] overflow-y-auto rounded-md border border-foreground/30 bg-card md:block">
            <div className="min-w-[1040px]">
              <div className="sticky top-0 z-20 grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-foreground/25 bg-table-header text-table-header-foreground">
                <div className="flex items-center justify-center px-1 py-2 text-[11px] font-semibold">
                  Jam
                </div>
                {DAYS.map((day) => (
                  <div
                    key={day}
                    className="flex items-center justify-between gap-1 border-l border-foreground/20 px-2 py-2"
                  >
                    <span className="text-xs font-semibold">{day}</span>
                    <span className="text-[11px] tabular-nums opacity-80">
                      {dayCounts.get(day) ?? 0}
                    </span>
                  </div>
                ))}
              </div>

              {JAM_KE.map((jam) => (
                <div
                  key={jam}
                  className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-foreground/20 last:border-b-0"
                >
                  <div className="flex min-h-[64px] items-start justify-center border-r border-foreground/25 bg-muted/40 px-1 py-2">
                    <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                      Ke-{jam}
                    </span>
                  </div>
                  {DAYS.map((day) => {
                    const items = byCell.get(`${day}|${jam}`) ?? [];
                    return (
                      <div
                        key={day}
                        className="min-h-[64px] border-l border-foreground/20 p-1.5"
                      >
                        {items.length > 0 ? (
                          <div className="space-y-1.5">
                            {items.map((item) => (
                              <ScheduleCard
                                key={item.id}
                                item={item}
                                canManage={canManage}
                                onEdit={openEdit}
                                onDelete={setDeleteTarget}
                              />
                            ))}
                          </div>
                        ) : canManage ? (
                          <button
                            type="button"
                            onClick={() => openAdd({ hari: day, jamKe: jam })}
                            aria-label={`Tambah jadwal hari ${day} jam ke-${jam}`}
                            title="Tambah jadwal"
                            className="group flex min-h-[52px] w-full items-center justify-center rounded-md border border-dashed border-transparent text-transparent transition-colors hover:border-foreground/25 hover:bg-muted/50 hover:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                          >
                            <Plus className="size-4" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Tampilan daftar per hari untuk ponsel */}
          <div className="space-y-4 md:hidden">
            {DAYS.filter((day) => (dayCounts.get(day) ?? 0) > 0).map(
              (day) => (
                <div
                  key={day}
                  className="overflow-hidden rounded-md border border-foreground/30 bg-card"
                >
                  <div className="flex items-center justify-between bg-table-header px-3 py-2 text-table-header-foreground">
                    <span className="text-xs font-semibold">{day}</span>
                    <span className="text-[11px] tabular-nums opacity-80">
                      {dayCounts.get(day) ?? 0} jadwal
                    </span>
                  </div>
                  <div className="space-y-2 p-2">
                    {rows
                      .filter((item) => item.hari === day)
                      .sort(
                        (a, b) =>
                          a.jamKe - b.jamKe ||
                          a.classroom.localeCompare(b.classroom),
                      )
                      .map((item) => (
                        <ScheduleCard
                          key={item.id}
                          item={item}
                          canManage={canManage}
                          showJam
                          onEdit={openEdit}
                          onDelete={setDeleteTarget}
                        />
                      ))}
                  </div>
                </div>
              ),
            )}
          </div>
        </>
      )}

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
            prefill={prefill}
            open={open}
            onOpenChange={(value) => {
              setOpen(value);
              if (!value) {
                setEditing(null);
                setPrefill(null);
              }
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
