"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function KinerjaFilters({
  month,
  mapelId,
  tingkat,
  mapelOptions,
  tingkatOptions,
}: {
  month: string;
  mapelId: string;
  tingkat: string;
  mapelOptions: { id: string; label: string }[];
  tingkatOptions: readonly string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function navigate(next: { month?: string; mapelId?: string; tingkat?: string }) {
    const qs = new URLSearchParams();
    qs.set("month", next.month ?? month);
    qs.set("mapelId", next.mapelId ?? mapelId);
    qs.set("tingkat", next.tingkat ?? tingkat);
    startTransition(() => {
      router.push(`/laporan-kinerja?${qs.toString()}`);
    });
  }

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/30 bg-card p-3">
      <div className="space-y-1">
        <Label htmlFor="kinerja-month" className="text-xs">
          Bulan
        </Label>
        <Input
          id="kinerja-month"
          type="month"
          value={month}
          disabled={pending}
          onChange={(event) => {
            const value = event.target.value;
            if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
              navigate({ month: value });
            }
          }}
          className="w-[170px]"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="kinerja-mapel" className="text-xs">
          Mata Pelajaran
        </Label>
        <Select
          value={mapelId}
          disabled={pending || mapelOptions.length === 0}
          onValueChange={(value) => navigate({ mapelId: value })}
        >
          <SelectTrigger id="kinerja-mapel" className="w-[200px]">
            <SelectValue placeholder="Pilih mapel" />
          </SelectTrigger>
          <SelectContent>
            {mapelOptions.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="kinerja-tingkat" className="text-xs">
          Tingkat
        </Label>
        <Select
          value={tingkat}
          disabled={pending}
          onValueChange={(value) => navigate({ tingkat: value })}
        >
          <SelectTrigger id="kinerja-tingkat" className="w-[130px]">
            <SelectValue placeholder="Tingkat" />
          </SelectTrigger>
          <SelectContent>
            {tingkatOptions.map((t) => (
              <SelectItem key={t} value={t}>
                Kelas {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
