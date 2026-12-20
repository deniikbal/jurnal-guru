"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  importClasses,
  type ClassImportResult,
} from "@/app/(app)/classes/actions";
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

type ImportSuccess = Extract<ClassImportResult, { ok: true }>;

export function ClassImportDialog() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportSuccess | null>(null);

  function handleOpenChange(value: boolean) {
    setOpen(value);
    if (!value) {
      setError(null);
      setResult(null);
      formRef.current?.reset();
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const res = await importClasses(formData);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setResult(res);
      if (res.imported > 0) {
        toast.success(`${res.imported} kelas berhasil diimpor.`);
      } else {
        toast.success("Tidak ada kelas baru untuk diimpor.");
      }
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="size-4" aria-hidden="true" />
          Import Excel
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import Kelas dari Excel</DialogTitle>
          <DialogDescription>
            Unggah file Excel berisi nama kelas.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-3">
            <div className="space-y-1 rounded-md border border-foreground/30 bg-card p-3 text-sm">
              <p>
                <span className="font-semibold tabular-nums">
                  {result.imported}
                </span>{" "}
                kelas ditambahkan
              </p>
              <p className="text-xs text-muted-foreground">
                Sudah ada (dilewati): {result.skippedExisting} · Duplikat dalam
                file: {result.skippedDuplicate} · Tidak valid:{" "}
                {result.invalid.length}
              </p>
            </div>
            {result.invalid.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium">Baris tidak valid</p>
                <ul className="max-h-32 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                  {result.invalid.map((item, index) => (
                    <li key={`${item.row}-${index}`}>
                      Baris {item.row}: &ldquo;{item.value}&rdquo; (
                      {item.reason})
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <DialogFooter>
              <Button onClick={() => setOpen(false)}>Tutup</Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            className="space-y-3"
          >
            <div className="space-y-2">
              <Label htmlFor="class-import-file">File Excel</Label>
              <Input
                id="class-import-file"
                name="file"
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                required
                disabled={pending}
              />
              <p className="text-xs text-muted-foreground">
                File berisi satu kolom nama kelas, satu kelas per baris. Baris
                judul seperti &ldquo;Nama Kelas&rdquo; dilewati. Kelas yang
                sudah ada tidak diduplikasi.
              </p>
              <Button asChild variant="ghost" size="sm" className="-ml-2">
                <a href="/api/classes/import-template" download>
                  <Download className="size-4" aria-hidden="true" />
                  Unduh template
                </a>
              </Button>
            </div>
            {error && (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={pending}
              >
                Batal
              </Button>
              <Button type="submit" disabled={pending}>
                {pending && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                Import
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
