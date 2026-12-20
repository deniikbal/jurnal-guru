"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <div className="rounded-md border border-foreground/30 bg-card p-8 text-center">
      <p className="text-sm font-semibold">Data gagal dimuat</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Periksa koneksi lalu coba lagi.
      </p>
      <Button className="mt-4" onClick={() => reset()}>
        Coba lagi
      </Button>
    </div>
  );
}
