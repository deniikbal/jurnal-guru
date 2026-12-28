"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Images, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export type JournalPhoto = {
  id: string;
  fileName: string;
  caption: string | null;
  position: number;
};

export function JournalPhotosDialog({
  journalId,
  label = "Foto",
}: {
  journalId: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<JournalPhoto[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<JournalPhoto | null>(null);
  const [preview, setPreview] = useState<JournalPhoto | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/mobile/journals/${journalId}/photos`, {
      cache: "no-store",
    });
    if (!res.ok) {
      setItems([]);
      return;
    }
    const body = (await res.json()) as { items?: JournalPhoto[] };
    setItems(body.items ?? []);
  }, [journalId]);

  useEffect(() => {
    if (!open) return;
    setItems(null);
    load();
  }, [open, load]);

  async function upload(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Berkas harus berupa gambar.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran foto maksimal 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/mobile/journals/${journalId}/photos`, {
        method: "POST",
        body: form,
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(body.error ?? "Gagal mengunggah foto.");
        return;
      }
      toast.success("Foto tersimpan.");
      await load();
    } catch {
      toast.error("Gagal mengunggah foto. Periksa koneksi lalu coba lagi.");
    } finally {
      setUploading(false);
    }
  }

  function removePhoto(photo: JournalPhoto) {
    setDeleting(true);
    fetch(`/api/mobile/photos/${photo.id}`, { method: "DELETE" })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          toast.error(body.error ?? "Gagal menghapus foto.");
          return;
        }
        toast.success("Foto dihapus.");
        await load();
      })
      .catch(() => toast.error("Gagal menghapus foto. Periksa koneksi."))
      .finally(() => setDeleting(false));
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Images className="size-4" aria-hidden="true" />
            {label}
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Foto Jurnal</DialogTitle>
            <DialogDescription>
              Dokumentasi kegiatan dari kamera atau berkas di HP. Maksimal 6
              foto per jurnal.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) upload(file);
                event.target.value = "";
              }}
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) upload(file);
                event.target.value = "";
              }}
            />
            <Button
              type="button"
              size="sm"
              onClick={() => cameraRef.current?.click()}
              disabled={uploading || (items?.length ?? 0) >= 6}
            >
              <Camera className="size-4" aria-hidden="true" />
              Kamera
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => galleryRef.current?.click()}
              disabled={uploading || (items?.length ?? 0) >= 6}
            >
              <Images className="size-4" aria-hidden="true" />
              Dari Galeri
            </Button>
            {uploading && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Mengunggah...
              </span>
            )}
          </div>

          {items === null ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Memuat foto...
            </div>
          ) : items.length === 0 ? (
            <Empty className="rounded-md border-0 py-6">
              <EmptyHeader>
                <EmptyTitle>Belum ada foto</EmptyTitle>
                <EmptyDescription>
                  Ambil foto kegiatan dengan kamera atau pilih dari galeri HP.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="grid max-h-[55vh] grid-cols-2 gap-2 overflow-y-auto">
              {items.map((photo) => (
                <li key={photo.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => setPreview(photo)}
                    aria-label={`Perbesar foto ${photo.caption ?? photo.fileName}`}
                    className="block w-full cursor-zoom-in overflow-hidden rounded-md border border-foreground/30"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/mobile/photos/${photo.id}/raw`}
                      alt={photo.caption ?? photo.fileName}
                      className="aspect-square w-full object-cover"
                      loading="lazy"
                    />
                  </button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-xs"
                    className="absolute right-1 top-1"
                    aria-label={`Hapus foto ${photo.caption ?? photo.fileName}`}
                    onClick={() => setDeleteTarget(photo)}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                  {photo.caption && (
                    <p className="mt-1 line-clamp-1 text-[10px] text-muted-foreground">
                      {photo.caption}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={preview !== null}
        onOpenChange={(value) => {
          if (!value) setPreview(null);
        }}
      >
        <DialogContent className="w-full max-w-[calc(100%-1rem)] overflow-hidden bg-black p-0 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Foto Jurnal</DialogTitle>
            <DialogDescription>
              {preview?.caption ?? preview?.fileName ?? ""}
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={`/api/mobile/photos/${preview.id}/raw`}
              alt={preview.caption ?? preview.fileName}
              className="max-h-[75dvh] w-full bg-black object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(value) => {
          if (!value) setDeleteTarget(null);
        }}
        title="Hapus foto ini?"
        description="Foto dihapus dari jurnal dan Google Drive, dan tidak bisa dikembalikan."
        pending={deleting}
        onConfirm={() => {
          if (deleteTarget) removePhoto(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </>
  );
}
