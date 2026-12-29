"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import type { KinerjaReportData } from "@/lib/kinerja-report";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function todayISO() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

function formatDateID(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  const bulan = [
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
  return `${d} ${bulan[m - 1]} ${y}`;
}

function Missing() {
  return (
    <span className="rounded-sm bg-amber-100 px-1 py-0.5 text-[10px] font-medium text-amber-800">
      belum diisi
    </span>
  );
}

export function KinerjaPreview({ data }: { data: KinerjaReportData }) {
  const router = useRouter();
  const [kendala, setKendala] = useState("");
  const [tindakLanjut, setTindakLanjut] = useState("");
  const [tempat, setTempat] = useState(data.tempat);
  const [tanggal, setTanggal] = useState(todayISO());
  const [downloading, setDownloading] = useState(false);

  const downloadUrl = useMemo(() => {
    const qs = new URLSearchParams();
    qs.set("month", data.month);
    if (data.mapelId) qs.set("mapelId", data.mapelId);
    qs.set("tingkat", data.tingkat);
    if (kendala.trim()) qs.set("kendala", kendala);
    if (tindakLanjut.trim()) qs.set("tindakLanjut", tindakLanjut);
    if (tempat.trim()) qs.set("tempat", tempat.trim());
    qs.set("tanggal", tanggal);
    return `/api/laporan-kinerja/docx?${qs.toString()}`;
  }, [data.month, data.mapelId, data.tingkat, kendala, tindakLanjut, tempat, tanggal]);

  function download() {
    setDownloading(true);
    window.location.href = downloadUrl;
    window.setTimeout(() => setDownloading(false), 1500);
  }

  const kualitasText =
    data.realisasi.kualitas != null
      ? `${data.realisasi.kualitas.toFixed(2).replace(".", ",")}%`
      : "-";

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-foreground/30 bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-foreground/20 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">Pratinjau Laporan</h2>
            <p className="text-xs text-muted-foreground">
              Kendala, tindak lanjut, tempat, dan tanggal bisa diedit sebelum diunduh.
            </p>
          </div>
          <Button type="button" onClick={download} disabled={downloading}>
            {downloading ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            Unduh Word (.docx)
          </Button>
        </div>

        <div className="space-y-5 p-4 text-sm sm:p-6">
          <div className="text-center">
            <h3 className="text-base font-bold tracking-wide">
              LAPORAN KINERJA BULANAN
            </h3>
            <p className="text-sm">
              Bulan: {data.monthLabel.split(" ")[0]} {data.year}
            </p>
          </div>

          <section className="space-y-1.5">
            <h4 className="font-semibold">A. Identitas</h4>
            <div className="overflow-x-auto rounded-md border border-foreground/30">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-foreground/15">
                  <tr>
                    <th className="w-40 border-r border-foreground/15 px-3 py-2 text-left font-semibold">
                      Nama
                    </th>
                    <td className="px-3 py-2">{data.teacherName}</td>
                  </tr>
                  <tr>
                    <th className="border-r border-foreground/15 px-3 py-2 text-left font-semibold">
                      NIP
                    </th>
                    <td className="px-3 py-2">
                      {data.teacherNip || <Missing />}
                    </td>
                  </tr>
                  <tr>
                    <th className="border-r border-foreground/15 px-3 py-2 text-left font-semibold">
                      Unit Kerja
                    </th>
                    <td className="px-3 py-2">{data.schoolName}</td>
                  </tr>
                  <tr>
                    <th className="border-r border-foreground/15 px-3 py-2 text-left font-semibold">
                      Mata Pelajaran
                    </th>
                    <td className="px-3 py-2">
                      {data.mapelName ? (
                        `${data.mapelName} Kelas ${data.tingkat}`
                      ) : (
                        <Missing />
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-semibold">B. Indikator Kinerja</h4>
            <p>{data.indikator}</p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-semibold">C. Target dan Realisasi</h4>
            <div className="overflow-x-auto rounded-md border border-foreground/30">
              <table className="w-full text-sm">
                <thead className="bg-[#D9E2F3]">
                  <tr>
                    <th className="border-r border-foreground/15 px-3 py-2 text-left font-semibold">
                      Aspek
                    </th>
                    <th className="border-r border-foreground/15 px-3 py-2 text-left font-semibold">
                      Target
                    </th>
                    <th className="border-r border-foreground/15 px-3 py-2 text-left font-semibold">
                      Realisasi
                    </th>
                    <th className="px-3 py-2 text-left font-semibold">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-foreground/15">
                  <tr>
                    <td className="border-r border-foreground/15 px-3 py-2">Kuantitas</td>
                    <td className="border-r border-foreground/15 px-3 py-2">
                      {data.targets.siswa} siswa
                    </td>
                    <td className="border-r border-foreground/15 px-3 py-2">
                      {data.realisasi.siswa} siswa
                    </td>
                    <td className="px-3 py-2">Jumlah siswa yang terbimbing</td>
                  </tr>
                  <tr>
                    <td className="border-r border-foreground/15 px-3 py-2">Kualitas</td>
                    <td className="border-r border-foreground/15 px-3 py-2">
                      {String(data.targets.kualitas).replace(".", ",")}%
                    </td>
                    <td className="border-r border-foreground/15 px-3 py-2">
                      {kualitasText}
                    </td>
                    <td className="px-3 py-2">Tingkat ketersesuaian pembimbingan</td>
                  </tr>
                  <tr>
                    <td className="border-r border-foreground/15 px-3 py-2">Waktu</td>
                    <td className="border-r border-foreground/15 px-3 py-2">
                      {data.targets.bulan} bulan
                    </td>
                    <td className="border-r border-foreground/15 px-3 py-2">
                      Bulan ke-{data.bulanKe}
                    </td>
                    <td className="px-3 py-2">Ketepatan waktu sesuai jadwal</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">
              Kualitas = {data.realisasi.siswa} siswa Hadir ÷ {data.realisasi.totalSiswa}{" "}
              siswa kelas {data.tingkat} × 100%.
            </p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-semibold">D. Uraian Kegiatan</h4>
            <div className="max-h-[45vh] overflow-auto rounded-md border border-foreground/30">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-[#D9E2F3]">
                  <tr>
                    <th className="w-44 border-r border-foreground/15 px-3 py-2 text-left font-semibold">
                      Tanggal
                    </th>
                    <th className="border-r border-foreground/15 px-3 py-2 text-left font-semibold">
                      Kegiatan
                    </th>
                    <th className="w-44 px-3 py-2 text-left font-semibold">Bukti Dukung</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-foreground/15">
                  {data.kegiatan.length === 0 ? (
                    <tr>
                      <td className="px-3 py-2 text-muted-foreground">-</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        Belum ada jurnal pada bulan terpilih.
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">-</td>
                    </tr>
                  ) : (
                    data.kegiatan.map((k, i) => (
                      <tr key={i}>
                        <td className="border-r border-foreground/15 px-3 py-2 align-top">
                          {k.tanggal}
                        </td>
                        <td className="whitespace-pre-line border-r border-foreground/15 px-3 py-2 align-top">
                          {k.uraian} ({k.kelas})
                        </td>
                        <td className="px-3 py-2 align-top">{k.bukti}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-semibold">E. Kendala</h4>
            <Textarea
              id="kinerja-kendala"
              value={kendala}
              onChange={(e) => setKendala(e.target.value)}
              placeholder="Tulis kendala selama bulan ini (satu baris per poin)."
              rows={3}
            />
          </section>

          <section className="space-y-1.5">
            <h4 className="font-semibold">F. Tindak Lanjut</h4>
            <Textarea
              id="kinerja-tindak-lanjut"
              value={tindakLanjut}
              onChange={(e) => setTindakLanjut(e.target.value)}
              placeholder="Tulis tindak lanjut (satu baris per poin)."
              rows={3}
            />
          </section>

          <section className="grid gap-3 sm:grid-cols-2 sm:max-w-md sm:ml-auto">
            <div className="space-y-1">
              <Label htmlFor="kinerja-tempat" className="text-xs">
                Tempat
              </Label>
              <Input
                id="kinerja-tempat"
                value={tempat}
                onChange={(e) => setTempat(e.target.value)}
                placeholder="Bantarujeg"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="kinerja-tanggal" className="text-xs">
                Tanggal laporan
              </Label>
              <Input
                id="kinerja-tanggal"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
              />
            </div>
          </section>

          <section className="grid gap-6 sm:grid-cols-2 pt-2">
            <div className="space-y-1">
              <p>Mengetahui,</p>
              <p>Kepala Sekolah</p>
              <div className="h-16" />
              <p className="font-semibold">
                {data.principalName || <Missing />}
              </p>
              <p>NIP. {data.principalNip || ".............................."}</p>
            </div>
            <div className="space-y-1">
              <p className="sm:text-right">
                {tempat || data.tempat}, {formatDateID(tanggal)}
              </p>
              <p>Guru Mata Pelajaran</p>
              <div className="h-16" />
              <p className="font-semibold">{data.teacherName}</p>
              <p>NIP. {data.teacherNip || ".............................."}</p>
            </div>
          </section>
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="button" variant="outline" onClick={() => router.refresh()}>
          Segarkan data
        </Button>
      </div>
    </div>
  );
}
