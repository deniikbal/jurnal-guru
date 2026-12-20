"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  saveActivity,
  type ActivityActionState,
} from "@/app/(app)/activities/actions";
import { todayISO } from "@/lib/format";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";

export type ActivityFormData = {
  id: number;
  date: string;
  time: string;
  subject: string;
  className: string;
  notes: string | null;
};

const initialState: ActivityActionState = null;

export function ActivityFormDialog({
  activity,
  trigger,
}: {
  activity?: ActivityFormData;
  trigger: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    saveActivity,
    initialState,
  );

  useEffect(() => {
    if (state?.ok) {
      toast.success(
        activity ? "Kegiatan berhasil diperbarui." : "Kegiatan berhasil disimpan.",
      );
      setOpen(false);
      router.refresh();
    } else if (state?.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {activity ? "Edit Kegiatan" : "Catat Kegiatan"}
          </DialogTitle>
          <DialogDescription>
            {activity
              ? "Ubah data kegiatan mengajar."
              : "Isi data kegiatan mengajar yang dilakukan."}
          </DialogDescription>
        </DialogHeader>
        <form
          action={formAction}
          key={open ? "open" : "closed"}
          className="space-y-4"
        >
          {activity && <input type="hidden" name="id" value={activity.id} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="date">Tanggal</Label>
              <Input
                id="date"
                name="date"
                type="date"
                defaultValue={activity?.date ?? todayISO()}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="time">Jam</Label>
              <Input
                id="time"
                name="time"
                type="time"
                defaultValue={activity?.time.slice(0, 5) ?? "07:00"}
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="subject">Mata Pelajaran</Label>
            <Input
              id="subject"
              name="subject"
              defaultValue={activity?.subject}
              placeholder="Contoh: Matematika"
              maxLength={100}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="className">Kelas</Label>
            <Input
              id="className"
              name="className"
              defaultValue={activity?.className}
              placeholder="Contoh: VIII A"
              maxLength={50}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Catatan (opsional)</Label>
            <Textarea
              id="notes"
              name="notes"
              defaultValue={activity?.notes ?? ""}
              placeholder="Materi atau ringkasan kegiatan"
              maxLength={500}
              rows={3}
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
              {activity ? "Simpan Perubahan" : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
