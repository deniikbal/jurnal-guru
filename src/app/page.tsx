import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  ClipboardPen,
  FileText,
  GraduationCap,
  NotebookPen,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: { absolute: "Jurnal Guru — Jurnal mengajar dan presensi siswa" },
  description:
    "Aplikasi sekolah untuk mencatat jadwal, jurnal mengajar, kehadiran siswa, penilaian, dan laporan bulanan guru.",
};

const FEATURES = [
  {
    icon: NotebookPen,
    title: "Jurnal harian",
    body: "Tulis materi yang diajarkan, catatan kelas, dan penilaian yang diberikan. Tersimpan per jadwal dan tanggal, lengkap dengan foto kegiatan.",
  },
  {
    icon: ClipboardCheck,
    title: "Kehadiran siswa",
    body: "Tandai hadir, sakit, izin, atau alpa per siswa di setiap sesi. Rekap bulanan Januari sampai Desember tersaji per kelas dan per mata pelajaran.",
  },
  {
    icon: ClipboardList,
    title: "Penilaian",
    body: "Jurnal yang ada penilaiannya ditandai dengan bobot dan nama penilaian, lalu skor siswa diisi per siswa. Rata-rata dihitung dari data yang tercatat.",
  },
  {
    icon: FileText,
    title: "Laporan bulanan PDF",
    body: "Ringkasan jurnal, kehadiran, dan nilai satu bulan untuk satu guru dalam berkas PDF siap cetak.",
  },
  {
    icon: ClipboardPen,
    title: "Laporan kinerja Word",
    body: "Laporan kinerja bulanan per mata pelajaran dan tingkat kelas dalam format .docx sesuai template sekolah.",
  },
  {
    icon: CalendarDays,
    title: "Jadwal dan data induk",
    body: "Admin mengatur jadwal per kelas dan guru, siswa, mapel, serta bobot nilai. Guru dapat menambah jadwal mengajarnya sendiri.",
  },
];

const STEPS = [
  {
    title: "Buka dashboard",
    body: "Jadwal hari ini tampil lengkap dengan penanda jurnal yang belum diisi.",
  },
  {
    title: "Catat jurnal dan presensi",
    body: "Materi, catatan, dan status kehadiran tiap siswa untuk setiap sesi.",
  },
  {
    title: "Isi nilai",
    body: "Pilih bobot dan nama penilaian pada jurnal, lalu masukkan skor siswa.",
  },
  {
    title: "Unduh laporan",
    body: "Laporan bulanan PDF dan laporan kinerja Word disusun dari data yang sama.",
  },
];

export default async function Home() {
  const session = await getSession();
  const appHref = session ? "/dashboard" : "/login";

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <GraduationCap className="size-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold">Jurnal Guru</span>
          </Link>
          <nav
            aria-label="Bagian halaman"
            className="hidden items-center gap-5 text-sm text-muted-foreground sm:flex"
          >
            <a href="#fitur" className="hover:text-foreground">
              Fitur
            </a>
            <a href="#tampilan" className="hover:text-foreground">
              Tampilan
            </a>
            <a href="#alur" className="hover:text-foreground">
              Alur kerja
            </a>
          </nav>
          <Button asChild size="sm">
            <Link href={appHref}>
              {session ? "Buka aplikasi" : "Masuk"}
            </Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="border-b border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center lg:py-16">
            <div className="space-y-5">
              <p className="text-xs font-semibold text-primary">
                Aplikasi guru dan admin sekolah
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                Jadwal, jurnal, presensi, sampai laporan bulanan dalam satu
                aplikasi.
              </h1>
              <p className="max-w-prose text-base leading-relaxed text-muted-foreground">
                Guru mencatat jurnal mengajar dan kehadiran siswa per sesi.
                Admin memantau jadwal, rekap kelas, dan data induk. Laporan
                bulanan PDF dan laporan kinerja Word dibuat dari data yang sama.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button asChild>
                  <Link href={appHref}>
                    {session ? "Buka aplikasi" : "Masuk ke aplikasi"}
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <a href="#alur">Lihat alur kerja</a>
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Akun dibuat oleh admin sekolah. Tidak ada pendaftaran mandiri.
              </p>
            </div>

            <figure className="overflow-hidden rounded-lg border border-border bg-card">
              <Image
                src="/landing/dashboard.webp"
                alt="Dashboard Jurnal Guru menampilkan jadwal hari ini dengan tombol Isi Jurnal."
                width={1600}
                height={815}
                priority
                sizes="(min-width: 1024px) 640px, 100vw"
                className="h-auto w-full"
              />
              <figcaption className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
                Dashboard: jadwal hari ini dan status pengisian jurnal.
              </figcaption>
            </figure>
          </div>
        </section>

        <section id="fitur" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Yang bisa dikerjakan
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Guru mendapatkan layar kerja harian, admin mendapatkan rekap
              sekolah dan data induk.
            </p>

            <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title}>
                    <dt className="flex items-center gap-2.5 text-sm font-semibold">
                      <span className="flex size-8 items-center justify-center rounded-md bg-accent text-accent-foreground">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      {feature.title}
                    </dt>
                    <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feature.body}
                    </dd>
                  </div>
                );
              })}
            </dl>

            <p className="mt-10 flex items-start gap-2 text-sm text-muted-foreground">
              <UsersRound
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                Tersedia juga halaman siswa untuk guru, serta pengelolaan guru,
                kelas, mapel, dan bobot nilai untuk admin.
              </span>
            </p>
          </div>
        </section>

        <section id="tampilan" className="border-b border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Tampilan aplikasi
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Tangkapan layar langsung dari aplikasi yang berjalan, memakai data
              sekolah.
            </p>

            <div className="mt-10 space-y-12">
              <figure>
                <Image
                  src="/landing/kehadiran.webp"
                  alt="Halaman kehadiran menampilkan tabel rekap per kelas dan per mata pelajaran untuk Desember 2026."
                  width={1600}
                  height={815}
                  sizes="(min-width: 1024px) 1120px, 100vw"
                  className="h-auto w-full rounded-lg border border-border"
                />
                <figcaption className="mt-3 max-w-prose text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Rekap kehadiran.
                  </span>{" "}
                  Jumlah sesi, hadir, sakit, izin, dan alpa per kelas, lalu per
                  mata pelajaran, dalam satu bulan.
                </figcaption>
              </figure>

              <figure className="lg:ml-auto lg:w-4/5">
                <Image
                  src="/landing/jadwal.webp"
                  alt="Halaman jadwal pembelajaran menampilkan tab hari dan daftar jadwal per jam."
                  width={1600}
                  height={815}
                  sizes="(min-width: 1024px) 896px, 100vw"
                  className="h-auto w-full rounded-lg border border-border"
                />
                <figcaption className="mt-3 max-w-prose text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Jadwal pembelajaran.
                  </span>{" "}
                  Jadwal disusun per kelas, guru, dan jam. Jadwal yang bentrok
                  di kelas atau guru yang sama ditolak saat disimpan.
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section id="alur" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Alur kerja guru
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Empat langkah dari jadwal pagi sampai laporan akhir bulan.
            </p>

            <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li key={step.title} className="border-t border-border pt-4">
                  <span className="text-xs font-semibold tabular-nums text-primary">
                    Langkah {index + 1}
                  </span>
                  <h3 className="mt-1.5 text-sm font-semibold">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">
                Mulai catat jurnal hari ini
              </h2>
              <p className="text-sm text-primary-foreground/85">
                Masuk dengan akun sekolah Anda.
              </p>
            </div>
            <Button
              asChild
              className="bg-accent text-accent-foreground hover:bg-accent/85"
            >
              <Link href={appHref}>
                {session ? "Buka aplikasi" : "Masuk ke aplikasi"}
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Aplikasi pencatatan kegiatan mengajar guru.</p>
          <Link href={appHref} className="text-foreground hover:underline">
            {session ? "Buka aplikasi" : "Masuk"}
          </Link>
        </div>
      </footer>
    </div>
  );
}
