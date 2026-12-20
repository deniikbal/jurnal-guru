"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteActivity } from "@/app/(app)/activities/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function DeleteActivityButton({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const res = await deleteActivity(id);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Kegiatan dihapus.");
        router.refresh();
      }
      setOpen(false);
    });
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Hapus kegiatan"
        title="Hapus"
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-3.5" />
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Hapus Kegiatan?"
        description="Kegiatan ini akan dihapus permanen dan tidak dapat dikembalikan."
        pending={pending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
