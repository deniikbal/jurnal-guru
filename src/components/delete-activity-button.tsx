"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteActivity } from "@/app/(app)/activities/actions";
import { Button } from "@/components/ui/button";

export function DeleteActivityButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="ghost"
      size="icon-xs"
      disabled={pending}
      aria-label="Hapus kegiatan"
      onClick={() => {
        if (!window.confirm("Hapus kegiatan ini?")) return;
        startTransition(async () => {
          const res = await deleteActivity(id);
          if (res?.error) {
            toast.error(res.error);
          } else {
            toast.success("Kegiatan dihapus.");
            router.refresh();
          }
        });
      }}
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <Trash2 className="size-3.5" />
      )}
    </Button>
  );
}
