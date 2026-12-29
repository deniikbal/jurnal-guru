"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { saveKinerjaSettings, type KinerjaSettingsState } from "@/app/(app)/laporan-kinerja/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export type KinerjaSettingsFormValues = {
  teacherName: string;
  teacherNip: string;
  schoolName: string;
  principalName: string;
  principalNip: string;
  mapelId: string;
  tingkat: string;
  indikator: string;
  targetSiswa: number;
  targetKualitas: number;
  targetBulan: number;
  periodStartMonth: number;
  tempat: string;
};

export function KinerjaSettingsForm({
  values,
  mapelOptions,
  tingkatOptions,
}: {
  values: KinerjaSettingsFormValues;
  mapelOptions: { id: string; label: string }[];
  tingkatOptions: readonly string[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<KinerjaSettingsState, FormData>(
    saveKinerjaSettings,
    null,
  );
  const [mapelId, setMapelId] = useState(values.mapelId);
  const [tingkat, setTingkat] = useState(values.tingkat);
  const [periodStartMonth, setPeriodStartMonth] = useState(
    String(values.periodStartMonth),
  );

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success("Pengaturan laporan disimpan.");
      router.refresh();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, router]);

  return (
    <Card className="p-4">
      <form action={formAction} className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">Identitas Pelapor</h2>
          <p className="text-xs text-muted-foreground">
            Diisi sekali, dipakai untuk setiap laporan.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="teacherName" className="text-xs">
              Nama Guru
            </Label>
            <Input id="teacherName" name="teacherName" defaultValue={values.teacherName} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="teacherNip" className="text-xs">
              NIP Guru
            </Label>
            <Input
              id="teacherNip"
              name="teacherNip"
              defaultValue={values.teacherNip}
              inputMode="numeric"
              placeholder="NIP (opsional)"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="schoolName" className="text-xs">
              Nama Sekolah
            </Label>
            <Input id="schoolName" name="schoolName" defaultValue={values.schoolName} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="principalName" className="text-xs">
              Nama Kepala Sekolah
            </Label>
            <Input
              id="principalName"
              name="principalName"
              defaultValue={values.principalName}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="principalNip" className="text-xs">
              NIP Kepala Sekolah
            </Label>
            <Input
              id="principalNip"
              name="principalNip"
              defaultValue={values.principalNip}
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tempat" className="text-xs">
              Tempat
            </Label>
            <Input id="tempat" name="tempat" defaultValue={values.tempat} />
          </div>
        </div>

        <div className="space-y-1 pt-2">
          <h2 className="text-sm font-semibold">Kinerja</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="mapelId" className="text-xs">
              Mata Pelajaran
            </Label>
            <Select value={mapelId} onValueChange={setMapelId}>
              <SelectTrigger id="mapelId" className="w-full">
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
            <input type="hidden" name="mapelId" value={mapelId} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tingkat" className="text-xs">
              Tingkat
            </Label>
            <Select value={tingkat} onValueChange={setTingkat}>
              <SelectTrigger id="tingkat" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tingkatOptions.map((t) => (
                  <SelectItem key={t} value={t}>
                    Kelas {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input type="hidden" name="tingkat" value={tingkat} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="periodStartMonth" className="text-xs">
              Bulan Awal Periode
            </Label>
            <Select value={periodStartMonth} onValueChange={setPeriodStartMonth}>
              <SelectTrigger id="periodStartMonth" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BULAN.map((nama, index) => (
                  <SelectItem key={nama} value={String(index + 1)}>
                    {nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input type="hidden" name="periodStartMonth" value={periodStartMonth} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="indikator" className="text-xs">
            Indikator Kinerja
          </Label>
          <Textarea
            id="indikator"
            name="indikator"
            defaultValue={values.indikator}
            rows={2}
            placeholder="Kosongkan untuk memakai teks otomatis: Terbimbingnya Siswa Kelas X Mata Pelajaran ... di ..."
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="targetSiswa" className="text-xs">
              Target Kuantitas (siswa)
            </Label>
            <Input
              id="targetSiswa"
              name="targetSiswa"
              type="number"
              min={1}
              defaultValue={values.targetSiswa}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="targetKualitas" className="text-xs">
              Target Kualitas (%)
            </Label>
            <Input
              id="targetKualitas"
              name="targetKualitas"
              type="number"
              min={0}
              max={100}
              step="0.01"
              defaultValue={values.targetKualitas}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="targetBulan" className="text-xs">
              Target Waktu (bulan)
            </Label>
            <Input
              id="targetBulan"
              name="targetBulan"
              type="number"
              min={1}
              max={12}
              defaultValue={values.targetBulan}
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button type="submit" disabled={pending}>
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            Simpan Pengaturan
          </Button>
        </div>
      </form>
    </Card>
  );
}
