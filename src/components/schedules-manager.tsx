"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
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
import { cn } from "@/lib/utils";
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
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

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
  selfTeacherName,
}: {
  editing: ScheduleItem | null;
  prefill: { hari: ScheduleDay; jamKe: number } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjects: ScheduleOption[];
  classes: ScheduleOption[];
  teachers: ScheduleOption[];
  selfTeacherName: string | null;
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
          key={
            editing
              ? `edit-${editing.id}`
              : `add-${prefill?.hari ?? ""}-${prefill?.jamKe ?? ""}`
          }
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

          {selfTeacherName ? (
            <div className="space-y-2">
              <Label>Guru</Label>
              <p className="text-sm">{selfTeacherName} (Anda)</p>
            </div>
          ) : (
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
          )}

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

export function SchedulesManager({
  rows,
  subjects,
  classes,
  teachers,
  canManage,
  selfTeacherName,
  defaultDay,
}: {
  rows: ScheduleItem[];
  subjects: ScheduleOption[];
  classes: ScheduleOption[];
  teachers: ScheduleOption[];
  canManage: boolean;
  selfTeacherName: string | null;
  defaultDay: ScheduleDay;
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
  const [selectedDay, setSelectedDay] = useState<ScheduleDay>(defaultDay);

  function dayRows(day: ScheduleDay) {
    return rows
      .filter((item) => item.hari === day)
      .sort(
        (a, b) =>
          a.jamKe - b.jamKe || a.classroom.localeCompare(b.classroom),
      );
  }

  function nextJamFor(day: ScheduleDay) {
    const used = new Set(dayRows(day).map((item) => item.jamKe));
    for (const jam of JAM_KE) {
      if (!used.has(jam)) return jam;
    }
    return 1;
  }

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

  const dayCounts = new Map<ScheduleDay, number>();
  for (const day of DAYS) {
    dayCounts.set(day, rows.filter((item) => item.hari === day).length);
  }
  const activeDays = DAYS.filter((day) => (dayCounts.get(day) ?? 0) > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {rows.length} jadwal
          {rows.length > 0 ? ` • ${activeDays.length} hari aktif` : ""}
        </p>
        {canManage && (
          <Button
            onClick={() =>
              openAdd({
                hari: selectedDay,
                jamKe: nextJamFor(selectedDay),
              })
            }
          >
            <Plus className="size-4" aria-hidden="true" />
            Tambah Jadwal
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-md border border-foreground/30 bg-card">
          <Empty className="rounded-md border-0 py-10">
            <EmptyHeader>
              <EmptyTitle>Belum ada jadwal</EmptyTitle>
              <EmptyDescription>
                {canManage
                  ? "Klik “Tambah Jadwal” untuk mengisi jadwal pertama."
                  : "Belum ada jadwal yang ditugaskan untuk Anda."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      ) : (
        <Tabs
          value={selectedDay}
          onValueChange={(value) => setSelectedDay(value as ScheduleDay)}
        >
          <TabsList
            aria-label="Pilih hari"
            className="grid h-auto w-full grid-cols-4 gap-1 rounded-md border border-foreground/30 bg-card p-1 group-data-horizontal/tabs:h-auto sm:grid-cols-7"
          >
            {DAYS.map((day) => (
              <TabsTrigger
                key={day}
                value={day}
                className="h-8 gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground after:hidden hover:bg-muted hover:text-foreground data-active:bg-accent data-active:text-accent-foreground data-active:shadow-none group-data-[variant=default]/tabs-list:data-active:shadow-none [@media(pointer:coarse)]:h-11"
              >
                <span>{day}</span>
                <span className="text-[11px] tabular-nums">
                  {dayCounts.get(day) ?? 0}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>

          {DAYS.map((day) => {
            const items = dayRows(day);
            return (
              <TabsContent key={day} value={day} className="mt-3 max-w-3xl">
                {items.length === 0 ? (
                  <div className="rounded-md border border-foreground/30 bg-card">
                    <Empty className="rounded-md border-0 py-8">
                      <EmptyHeader>
                        <EmptyTitle>
                          Tidak ada jadwal hari {day}
                        </EmptyTitle>
                        <EmptyDescription>
                          {canManage
                            ? "Tambahkan jadwal untuk hari ini, atau pilih hari lain pada tab di atas."
                            : "Belum ada jadwal yang ditugaskan untuk hari ini."}
                        </EmptyDescription>
                      </EmptyHeader>
                      {canManage && (
                        <EmptyContent>
                          <Button
                            variant="outline"
                            onClick={() =>
                              openAdd({ hari: day, jamKe: nextJamFor(day) })
                            }
                          >
                            <Plus className="size-4" aria-hidden="true" />
                            Tambah Jadwal di {day}
                          </Button>
                        </EmptyContent>
                      )}
                    </Empty>
                  </div>
                ) : (
                  <ol className="space-y-4" aria-label={`Jadwal hari ${day}`}>
                    {items.map((item, index) => (
                      <li key={item.id} className="flex gap-3">
                        <div className="flex w-[64px] shrink-0 flex-col items-end pt-0.5 sm:w-[84px]">
                          <span className="text-xs font-semibold tabular-nums">
                            {formatTime(item.jamMulai)}
                          </span>
                          <span className="text-[11px] tabular-nums text-muted-foreground">
                            {formatTime(item.jamSelesai)}
                          </span>
                          <span className="mt-1 text-[11px] text-muted-foreground">
                            Jam ke-{item.jamKe}
                          </span>
                        </div>

                        <div
                          className="relative flex w-3 shrink-0 justify-center"
                          aria-hidden="true"
                        >
                          <span
                            className={cn(
                              "absolute top-0 w-px bg-border",
                              index === items.length - 1
                                ? "h-5"
                                : "bottom-0",
                            )}
                          />
                          <span className="relative mt-1.5 size-2.5 rounded-full bg-primary ring-4 ring-accent" />
                        </div>

                        <div className="min-w-0 flex-1 rounded-md border border-foreground/30 bg-card p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm leading-snug font-semibold">
                                {item.mapel}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <Badge variant="secondary">
                                  {item.classroom}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {item.teacherName ?? "Belum ada guru"}
                                </span>
                              </div>
                            </div>
                            {canManage && (
                              <div className="-mt-1 -mr-1 flex shrink-0">
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={`Edit jadwal ${item.mapel} ${item.classroom} ${item.hari} jam ke-${item.jamKe}`}
                                  title="Edit jadwal"
                                  onClick={() => openEdit(item)}
                                >
                                  <Pencil
                                    className="size-4"
                                    aria-hidden="true"
                                  />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={`Hapus jadwal ${item.mapel} ${item.classroom} ${item.hari} jam ke-${item.jamKe}`}
                                  title="Hapus jadwal"
                                  onClick={() => setDeleteTarget(item)}
                                >
                                  <Trash2
                                    className="size-4"
                                    aria-hidden="true"
                                  />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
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
            selfTeacherName={selfTeacherName}
          />
        </>
      )}
    </div>
  );
}
