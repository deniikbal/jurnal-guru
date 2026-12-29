# Jurnal Guru

Aplikasi pencatatan kegiatan mengajar guru: login guru, jadwal pembelajaran,
kehadiran siswa, jurnal harian + penilaian siswa dengan bobot per mapel,
master data, dashboard, dan laporan.

Dibangun dengan **Next.js 15 (App Router, TypeScript)**, **shadcn/ui + Tailwind
CSS v4**, **Drizzle ORM**, dan **Neon PostgreSQL**.

- **Aplikasi Android native**: folder `android/` berisi aplikasi Android
  native penuh (`id.my.bethari.jurnal`, Java murni tanpa WebView/AndroidX)
  yang memanggil REST API mobile (`/api/mobile`, kontrak di
  `docs/mobile-api.md`): login, dashboard, jadwal, kehadiran, jurnal,
  penilaian + rekap, siswa, kelas, mapel, bobot nilai, guru, laporan. Build
  APK: `cd android && ./build_apk.sh` (lihat `android/README.md`).

## Fitur

- Login berbasis email + password (session HttpOnly cookie, JWT HS256, bcrypt)
- **Menu Kegiatan lama dihapus**: route `/activities`, halaman, form, dan
  komponen aksinya sudah dihapus (404). Dashboard memakai gaya UI seperti
  halaman Siswa: **5 kartu statistik berikon** (admin: Guru aktif, Jurnal
  bulan ini, Total jurnal, Dengan penilaian, Tanpa penilaian; guru: Jurnal
  hari ini, Jurnal bulan ini, Total jurnal, Dengan penilaian, Tanpa
  penilaian — dengan persentase dari total) dan card ber-toolbar **Jurnal
  Terbaru** (6 jurnal terakhir, baris ber-ikon kalender, mapel + badge kelas
  light petrol, tanggal · jam · guru, materi, badge Ada/Tanpa penilaian,
  tombol Lihat semua).
- **Admin**: dashboard semua guru, kelola akun guru di `/teachers` dengan gaya
  UI seperti halaman Siswa: 5 kartu statistik berikon (Total guru, Guru aktif,
  Nonaktif, Email sekolah, Wali kelas), card ber-toolbar **Daftar Guru**
  (avatar inisial, nama, email, status, dibuat, tombol reset password &
  aktif/nonaktif) dengan **pagination shadcn** 10 guru per halaman lewat
  `?page=n`, urut nama A–Z, tanpa scroll di dalam tabel.
- **Laporan (`/reports`, admin)**: filter otomatis Kelas (default kelas
  pertama), Dari/Sampai tanggal, dan Reset. Halaman memakai gaya UI seperti
  halaman Siswa: **5 kartu statistik berikon** (Kehadiran kelas + jumlah
  hadir/presensi, Jurnal tercatat + jumlah berpenilaian, Penilaian + jumlah
  jenis, Rata-rata nilai + jumlah nilai, Presensi tercatat + jumlah siswa).
  Tiga bagian per kelas dalam card ber-toolbar berikon: **Rekap Kehadiran**
  (tabel No, Nama, Hadir, Sakit, Izin, Alpa, % Kehadiran per siswa dari
  presensi periode), **Rekap Jurnal** (daftar baris seperti halaman Jurnal:
  ikon kalender, mapel + badge kelas, tanggal · hari · jam · guru, materi,
  badge jenis/bobot + jumlah siswa & rata-rata, atau "Tanpa penilaian"), dan
  **Rekap Nilai** (No, Nama, kolom per jenis penilaian/bobot dengan sub-kolom
  Quiz 1, Quiz 2, dst + Rata-rata). Tabel dibungkus `overflow-x-auto` dengan
  petunjuk geser di mobile. Laporan kegiatan lama (`activities`) beserta route
  export CSV-nya sudah dihapus.
- **Laporan Bulanan (`/monthly-report`, semua peran)**: laporan kinerja bulanan guru dalam PDF siap cetak (A4). Filter otomatis Bulan (`?month=YYYY-MM`, default bulan berjalan) + Select Guru untuk admin (guru hanya melihat laporannya sendiri). Halaman menampilkan 5 kartu statistik berikon (jurnal tercatat, dengan penilaian, rata-rata nilai, sesi presensi, kehadiran siswa) dan preview bagian: Rincian Jurnal Mengajar, Rekap Kehadiran Siswa per Kelas, Rekap Penilaian, Beban Mengajar Mingguan. Tombol **Unduh PDF** memanggil `GET /api/monthly-report/pdf?month=YYYY-MM[&teacherId=uuid]` (Node runtime, `jspdf`): kop sekolah, identitas guru, ringkasan kinerja, rincian jurnal (+ penilaian), rekap kehadiran per kelas, rekap penilaian, jadwal mingguan, blok tanda tangan, footer nomor halaman; role guru dipaksa ke `session.userId` (tidak bisa mengunduh guru lain). Helper: `src/lib/monthly-report.ts`.
- **Laporan Kinerja (`/laporan-kinerja`, semua peran)**: laporan kinerja bulanan format Word (.docx) mengikuti `template-laporan-kinerja.docx`: judul + Bulan, A. Identitas (Nama, NIP, Unit Kerja, Mata Pelajaran), B. Indikator Kinerja, C. Target dan Realisasi (Kuantitas = siswa unik Hadir di mapel+tingkat bulan itu; Kualitas = siswa terbimbing ÷ total siswa tingkat × 100% dua desimal; Waktu = Bulan ke-n dari bulan awal periode), D. Uraian Kegiatan (jurnal bulan itu, kolom Tanggal/Kegiatan/Bukti Dukung berisi jumlah foto; header tabel berulang tiap halaman, baris tidak terpotong), E. Kendala, F. Tindak Lanjut (keduanya bisa diedit di pratinjau), tanda tangan Kepala Sekolah & Guru. Filter otomatis Bulan (`?month=YYYY-MM`), Mapel (`?mapelId=`), Tingkat X/XI/XII (`?tingkat=`). Tombol **Unduh Word (.docx)** memanggil `GET /api/laporan-kinerja/docx` (Node runtime, pustaka `docx`). Data profil/target diisi sekali di `/laporan-kinerja/pengaturan` (tabel `kinerja_settings`: nama & NIP guru, sekolah, kepala sekolah + NIP, mapel, tingkat, indikator, target siswa/kualitas/bulan, bulan awal periode, tempat). Data kosong ditandai "(belum diisi)" di pratinjau/Word dan daftar kekurangan tampil di atas pratinjau. Helper: `src/lib/kinerja-report.ts`.
- **Master Data (admin)**: Kelas (`id`, `classroom`, `teacher_id` FK ke
  `users.id` ON DELETE SET NULL untuk wali kelas), Siswa (`id`, `name`,
  `gender`, `nis`, `classroom_id`, `created_at`, `updated_at`), Mapel (`id`,
  `mapel`) — CRUD. Siswa terhubung ke kelas lewat `classroom_id` (FK ke
  `classes.id`, `ON DELETE SET NULL`). Menu Siswa ada di rute `/students`
  (`StudentsManager`, judul halaman "Siswa") dengan **pagination shadcn**
  default 10 siswa per halaman lewat query `?page=n` (server `limit`/`offset`
  + `count`, urut kelas secara natural (X 1, X 2, …, X 12, XI MIPA 1,
  XI MIPA 2), lalu nama siswa A–Z dan NIS di dalam kelas, nomor halaman
  dengan ellipsis, Sebelumnya/
  Berikutnya, teks "Menampilkan a–b dari n siswa") dan tanpa scroll vertikal
  di dalam tabel (hanya `overflow-x-auto`). Di atas tabel ada 5 kartu
  statistik dari data penuh: Total siswa, Laki-laki, Perempuan, Kelas, dan
  Rata-rata per kelas (grid 2 kolom di mobile, 3 di sm, 5 di lg), masing-masing
  dengan ikon dalam kotak warna light petrol (`bg-table-header`) dan keterangan
  persentase/ringkasan. Tabel berada di dalam card dengan toolbar (judul
  "Daftar Siswa" + tombol Tambah Siswa), baris berisi avatar inisial, nama +
  NIS, badge gender, badge kelas (light petrol), kolom Dibuat/Diperbarui
  tersembunyi di bawah `lg`, dan footer pagination terpisah garis; di bawah
  `sm` kolom Gender disembunyikan dan gender tampil di bawah NIS.
  Halaman `/classes` memakai `ClassesManager` dengan gaya seperti halaman
  Siswa: 5 kartu statistik berikon (Total kelas, Total siswa, Wali kelas
  terisi, Rata-rata per kelas, Kelas terbesar), tabel di dalam card
  ber-toolbar "Daftar Kelas" (tombol Import Excel + Tambah Kelas), urutan
  kelas natural lewat helper `classNaturalOrder()` (X 1, X 2, …, X 12,
  XI MIPA 1, XI MIPA 2) yang juga dipakai di semua dropdown pilihan kelas,
  kolom
  Kelas (ikon sekolah + nama), Wali Kelas (avatar inisial + nama atau badge
  "Belum ditentukan"), Jumlah (tombol "n siswa" pembuka AlertDialog daftar
  siswa dengan avatar inisial, nomor, nama, NIS), dan Aksi; di mobile kolom
  Wali Kelas disembunyikan dan tampil sebagai baris kecil di bawah nama kelas.
  Form tambah/edit berisi Nama Kelas + Select Wali Kelas (guru dari `users`
  role guru, opsi "Belum ditentukan", guru nonaktif ditandai).
  Tabel memakai **pagination shadcn** (`Pagination`, `PaginationContent`,
  `PaginationItem`, `PaginationLink`, `PaginationPrevious/Next`, `PaginationEllipsis`)
  dengan default 10 kelas per halaman lewat query `?page=n` (server
  `limit`/`offset` + total `count`, nomor halaman dengan ellipsis, tombol
  Sebelumnya/Berikutnya dengan aria-label Indonesia, teks "Menampilkan a–b
  dari n kelas"); tidak ada scroll vertikal di dalam tabel (hanya
  `overflow-x-auto` untuk layar sempit). Halaman `/classes` punya tombol
  **Import Excel** (`ClassImportDialog`):
  unggah file `.xlsx`/`.xls` berisi satu kolom nama kelas (baris judul seperti
  "Nama Kelas" dilewati, kelas yang sudah ada dan duplikat dalam file
  dilewati, baris tidak valid dilaporkan) lewat server action `importClasses`
  (library `xlsx`, validasi `classSchema`, insert batch, maks 2 MB); tersedia
  juga tautan unduh template di `/api/classes/import-template` (admin).
- **Jadwal Pembelajaran**: `hari` (Senin–Minggu), `jam_ke` (1–10),
  `jam_mulai`–`jam_selesai`, `mapel_id` (relasi `subjects`), `classroom_id`
  (relasi `classes`), `teacher_id` (relasi `users`, opsional). Bentrok kelas
  di slot yang sama dicegah via validasi + unique index
  (`schedules_class_slot_unique`); bentrok guru juga divalidasi.
  Halaman `/schedules` memakai tampilan **agenda per hari** (bukan tabel,
  bukan grid timetable): tab hari Senin–Minggu (komponen shadcn `Tabs`,
  masing-masing dengan jumlah jadwal; hari ini dipilih otomatis bila punya
  jadwal, jika tidak hari pertama yang berjadwal), lalu garis waktu vertikal —
  jam mulai/selesai besar di kiri + "Jam ke-n", titik garis waktu, dan kartu
  jadwal berisi mapel, badge kelas, dan nama guru. Hari kosong memakai `Empty`
  dengan tombol "Tambah Jadwal di {hari}". Tombol "Tambah Jadwal" membuka
  dialog yang sudah terisi hari terpilih + jam ke kosong berikutnya. Filter
  admin (Kelas, Guru) memakai Select yang langsung berpindah saat dipilih
  (tanpa tombol Filter) + tombol Reset; guru hanya melihat jadwalnya sendiri
  (read-only). Edit/Hapus ada di kartu jadwal (ikon dengan aria-label
  Indonesia) dan memakai dialog/AlertDialog.
- **Kehadiran (presensi siswa per sesi jadwal)**: tabel `attendances` —
  `id`, `schedule_id` (FK `schedules`, cascade), `student_id` (FK `students`,
  cascade), `date`, `status` enum `Hadir/Sakit/Izin/Alpa`, `notes`,
  `recorded_by` (FK `users`, set null), `created_at`, `updated_at`.
  Unique `(schedule_id, student_id, date)` sehingga simpan ulang = update
  (upsert). Admin bisa semua jadwal; guru hanya jadwal yang ditugaskan ke dia
  (`schedules.teacher_id`).
  Halaman `/attendance` memakai gaya yang sama seperti halaman Siswa:
  **5 kartu statistik berikon** (Total presensi + hint jumlah sesi, Hadir,
  Sakit, Izin, Alpa dengan persentase dari total), **Jadwal Hari Ini**
  (kartu sesi hari ini sesuai hari WIB dengan ikon buku, badge kelas light
  petrol, badge Sudah/Belum diisi, tombol Isi/Edit Kehadiran), **Rekap per
  Sesi** di dalam card ber-toolbar (baris per tanggal+sesi dengan ikon
  kalender, badge kelas, badge Hadir/Sakit/Izin/Alpa, tombol Detail) dengan
  **pagination shadcn** 10 sesi per halaman lewat `?page=n`
  (`AttendanceSessionPagination`, mempertahankan filter from/to/classroomId),
  serta filter tanggal & kelas yang otomatis berpindah tanpa tombol Filter;
  statistik dihitung dari seluruh presensi sesuai filter, bukan hanya halaman
  aktif.
  Pengisian kehadiran memakai **AlertDialog** (`AttendanceDialog`, dibuka dari
  tombol Isi/Edit Kehadiran pada kartu jadwal hari ini atau tombol Detail pada
  rekap): data siswa & presensi diambil lewat server action
  `getAttendanceSession`, lalu tiap siswa punya 4 tombol `Button size="sm"`
  shadcn dengan warna berbeda — Hadir hijau, Sakit kuning, Izin biru, Alpa
  merah (varian solid saat aktif, pucat saat tidak); default Hadir, ada tombol
  "Tandai semua Hadir", kolom catatan muncul bila status bukan Hadir atau
  sudah ada catatan, ringkasan jumlah status di footer dialog, dan
  `saveAttendance` mengembalikan `{ ok, error }` (dialog ditutup +
  `router.refresh()`). Halaman `/attendance/record` lama sudah dihapus.
- **Jurnal Harian**: tabel `journals` — `id`, `schedule_id` (FK `schedules`,
  cascade), `date`, `teacher_id` (FK `users`, set null), `materi`,
  `has_assessment` (boolean), `grade_weight_id` (FK `grade_weights`, set
  null), timestamps; unique `(schedule_id, date)`.
  Tabel `assessments` — `id`, `journal_id` (FK `journals`, cascade),
  `student_id` (FK `students`, cascade), `score` (double, 0–100),
  timestamps; unique `(journal_id, student_id)`.
  Halaman `/journals` memakai gaya UI yang sama seperti halaman Siswa:
  **5 kartu statistik berikon** (Total jurnal, Dengan penilaian, Tanpa
  penilaian dengan persentase, Nilai tercatat + jumlah jurnal berpenilaian,
  Rata-rata nilai + jumlah nilai), **Jadwal Hari Ini** (kartu sesi hari WIB
  dengan ikon buku, badge kelas light petrol, badge Sudah/Belum diisi, tombol
  Isi Jurnal / Edit Jurnal), dan **Rekap Jurnal** di dalam card ber-toolbar
  (baris berisi ikon kalender, mapel + badge kelas, tanggal · hari · jam,
  materi, badge Ada/Tanpa penilaian, detail jenis/bobot/siswa/rata-rata,
  tombol Edit) dengan **pagination shadcn** 10 jurnal per halaman lewat
  `?page=n` (`ListPagination`, mempertahankan filter from/to/classroomId).
  Semua tombol jurnal membuka **Dialog** `JournalDialog` langsung di halaman
  (tanpa pindah halaman) — materi (Textarea, autofocus), Switch "Ada
  penilaian pada pertemuan ini" yang bila aktif menampilkan Select jenis
  penilaian + daftar siswa dengan input nilai 0–100 (bukan tabel; kosong =
  tidak dinilai). Tombol **"Jadwal & tanggal lain"** membuka dialog yang sama
  dengan pemilih Jadwal + Tanggal untuk mengisi jurnal di luar jadwal hari
  ini (prefill bila jurnal sudah ada). Data diambil lewat server action
  `getJournalSession`, `saveJournal` mengembalikan `{ ok, error }` lalu dialog
  ditutup + `router.refresh()`. Filter Kelas/tanggal otomatis. Admin melihat
  semua; guru hanya jadwalnya.
  Halaman `/journals/record` lama sudah dihapus.
- **Penilaian**: halaman `/assessments` (menu sidebar "Penilaian") merangkum
  semua penilaian yang dibuat dari jurnal harian. Halaman memakai gaya UI
  seperti halaman Siswa dengan **Tabs shadcn** (`Tabs`, `TabsList`,
  `TabsTrigger`, `TabsContent`): **Daftar Nilai** dan **Rekap Nilai**. Tab
  tersimpan di query `?tab=rekap` dan dipertahankan saat filter diubah.
  Tab **Daftar Nilai** berisi **5 kartu statistik berikon** (Total penilaian,
  Siswa dinilai + jumlah penilaian, Rata-rata keseluruhan + jumlah nilai,
  Nilai tertinggi, Nilai terendah — dihitung dari seluruh penilaian sesuai
  filter), lalu card ber-toolbar **Daftar Penilaian** (baris berisi ikon
  kalender, mapel + badge kelas light petrol + badge jenis/bobot, tanggal ·
  hari · jam · guru, materi, ringkasan siswa dinilai/tertinggi/terendah,
  rata-rata, tombol Isi Nilai) dengan **pagination shadcn** 10 penilaian per
  halaman lewat `?page=n`. Tab **Rekap Nilai** menampilkan card per kelas
  dengan toolbar berikon (nama kelas + jumlah siswa & penilaian) dan tabel
  berisi kolom No, Nama, grup kolom per jenis penilaian/bobot dengan
  sub-kolom urut tanggal seperti "Quiz 1", "Quiz 2", "Tugas 1", dan kolom
  Rata-rata; nilai kosong ditandai "-"; tabel dalam `overflow-x-auto` dengan
  petunjuk geser di mobile. Filter otomatis Kelas / Mata Pelajaran /
  Dari–Sampai tanggal + Reset.
  Tombol **Isi Nilai** membuka `AssessmentScoreDialog` yang fokus ke pengisian
  nilai saja: judul dialog menyebut nama penilaian + bobot (mis. "Nilai Quiz
  (20%)"), deskripsi mapel · kelas · tanggal · jam, lalu daftar siswa kelas
  dengan input nilai 0–100 (prefill nilai lama, kosong = tidak dinilai; tanpa
  textarea materi/switch). Data lewat server action `getAssessmentEntry` dan
  `saveAssessmentScores` (validasi 0–100 dijalankan sebelum menulis, minimal
  satu nilai). Penyimpanan nilai bersifat **upsert per siswa dalam satu
  `db.batch` transaksi** (`insert ... onConflictDoUpdate` pada unique
  `(journal_id, student_id)` + hapus baris siswa yang dikosongkan dengan
  `NOT IN`, plus update `journals.updated_at`) sehingga id & `created_at` nilai
  lama tetap, tidak ada hapus-semua lalu insert ulang, dan bila gagal tidak ada
  perubahan yang tersimpan. Jalur `saveJournal` (halaman `/journals`) memakai
  pola batch yang sama untuk update jurnal + nilai, dan insert jurnal baru +
  nilai dalam satu batch dengan id UUID yang dibangkitkan. Edit jurnal (materi,
  penilaian) tetap hanya di halaman `/journals`. Admin melihat semua; guru
  hanya jadwalnya.
- **Desain (DESIGN.md e-Rapor)**: dokumen arah desain ada di root repo
  (`DESIGN.md`, termasuk `Dial: ENERGY 1 / RHYTHM 2 / MOTION 1`). Token warna di `src/app/globals.css` (light
  saja, tanpa dark mode): petrol `hsl(190 72% 21%)` sebagai primary, netral
  hangat `hsl(30 12% 12%)` foreground, muted `hsl(40 24% 95%)`, aksen kunyit
  `hsl(36 85% 92%)` hanya untuk keadaan aktif sidebar, `--destructive
  hsl(0 72% 45%)`, `--table-header hsl(192 45% 85%)` /
  `--table-header-foreground hsl(190 72% 21%)`, `--accent-bright
  hsl(36 95% 55%)`, `--radius: 0.375rem` (6px; `rounded-md`/`rounded-lg` = 6px).
  Font `Google Sans Flex` di-self-host (`src/app/fonts/GoogleSansFlex-latin.woff2`,
  `next/font/local`, variabel `--font-google-sans`) karena belum ada di
  `next/font/google`. Komponen dasar disesuaikan: label 12px semibold, Input
  dan SelectTrigger `h-8` (44px pada `pointer: coarse`), semua ukuran Button
  `h-8` (ikon 32x32, 44px pada sentuh), Card/Tabel/Dialog radius 6px border
  `foreground/30` tanpa shadow (shadow-md hanya dialog/dropdown), header tabel
  sticky dengan fill `table-header` dan sel `py-1.5 text-xs`, Dialog/AlertDialog
  header ber-fill `table-header` dan footer strip `bg-muted/60`. State memuat
  (`(app)/loading.tsx`) dan gagal dengan tombol coba lagi (`(app)/error.tsx`)
  tersedia untuk semua halaman aplikasi. Tabel kosong memakai komponen shadcn
  `Empty` (`EmptyHeader`, `EmptyMedia`, `EmptyTitle`, `EmptyDescription`) di
  dalam satu baris `colSpan` penuh sehingga header tabel tetap terlihat.
- **Bobot Nilai per mapel**: tabel `grade_weights` — `id` (uuid), `subject_id`
  (FK `subjects.id`, cascade, NOT NULL), `name`, `weight` (double, persen),
  timestamps; unik `(subject_id, name)`. Menu `/grade-weights` (admin) punya
  filter Mapel (Select, otomatis berpindah saat mapel dipilih, default mapel
  pertama) dan ringkasan per mapel
  ("PKWU: 4 jenis penilaian, total bobot 100%" + badge "Lengkap 100%" /
  "Kurang X%"). CRUD jenis penilaian + bobot (mis. Quiz 20%, Tugas 20%,
  Ulangan Harian 30%, ASAS 30%); dialog memilih Mapel. Aturan per mapel: nama
  unik (case-insensitive), bobot 0,01–100, total bobot mapel maksimal 100%.
  Jurnal Harian memilih jenis penilaian dari `grade_weights` yang mapelnya
  sama dengan mapel jadwal (`journals.grade_weight_id` FK on delete set null)
  dan server action menolak bobot dari mapel lain; rekap jurnal menampilkan
  nama jenis + bobotnya. Jurnal "Tugas" lama sudah dimigrasikan ke bobot
  Tugas PKWU. `scripts/seed-weights.mjs [NamaMapel]` mengisi bobot default
  (tanpa argumen: semua mapel; hanya yang belum punya).
- **Semua ID memakai UUID** (`uuid` + `gen_random_uuid()`): `users.id`,
  `activities.id`, `activities.teacher_id`, `classes.id`, `students.id`,
  `students.classroom_id`, `subjects.id`
- Sidebar memakai komponen resmi shadcn **Sidebar** (`SidebarProvider`,
  `Sidebar` collapsible icon (varian default, menempel penuh atas-bawah),
  `SidebarHeader/Content/Footer`,
  `SidebarGroup`, `SidebarMenu`, `SidebarRail`, `SidebarInset`,
  `SidebarTrigger`); di mobile otomatis jadi Sheet dan menutup saat pindah menu.
  Menu **Master Data** di grup Administrasi adalah item buka/tutup
  (`Collapsible` + `CollapsibleTrigger` + `CollapsibleContent`,
  `SidebarMenuSub`/`SidebarMenuSubItem`/`SidebarMenuSubButton`) berisi submenu
  **Kelas, Siswa, Mapel, Bobot Nilai**; otomatis terbuka saat rute master data
  aktif, dan saat sidebar diciutkan ke ikon submenunya disembunyikan.
  Header memakai komponen shadcn **Breadcrumb** (`Breadcrumb`, `BreadcrumbList`,
  `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator`)
  yang dihitung dari `usePathname()`: Dashboard / halaman.
  Di layar kecil hanya nama halaman aktif yang tampil.
- Tabel tidak menampilkan kolom ID; konfirmasi hapus/nonaktifkan memakai
  AlertDialog shadcn (`src/components/confirm-dialog.tsx`), bukan `confirm()`
- Semua kontrol UI memakai komponen shadcn (`src/components/ui/*`,
  style `radix-nova`) tanpa modifikasi; `npx shadcn diff` → "No updates found."
  Dropdown memakai `Select` shadcn (tidak ada `<select>` native).
- Halaman admin dilindungi di server (bukan hanya menu yang disembunyikan)

## Konfigurasi

Buat `.env.local` (jangan di-commit):

```bash
DATABASE_URL=postgresql://user:password@host.neon.tech/neondb?sslmode=require
AUTH_SECRET=<string acak panjang>
# Opsional: set 1 jika aplikasi diakses lewat HTTPS
COOKIE_SECURE=0
# Untuk seed admin awal
SEED_ADMIN_EMAIL=admin@sekolah.id
SEED_ADMIN_PASSWORD=admin123
```

## Perintah

Gunakan Node.js 20+/22 (di VPS ini: `/home/ubuntu/.nvm/versions/node/v22.24.0/bin`).

```bash
npm install
npm run db:push     # buat/sinkronkan tabel ke Neon
npm run db:seed     # buat akun admin awal (jika belum ada)
npm run build
npm run start -- -H 127.0.0.1 -p 3000
```

Pengembangan: `npm run dev` (Turbopack).

## Domain & HTTPS

- URL publik: **https://jurnal.bethari.my.id** (A record → `43.157.205.128`)
- **Caddy** sebagai reverse proxy + HTTPS otomatis (Let's Encrypt)
  - Config: `/etc/caddy/Caddyfile` (salinan di `deploy/Caddyfile`)
  - `systemctl status caddy` / `journalctl -u caddy -f`
- Aplikasi tetap listen di `127.0.0.1:3000`; `COOKIE_SECURE=1` sudah diset di
  `.env.local` karena diakses lewat HTTPS.

## Akses di VPS ini

Service systemd sudah aktif dan berjalan di `127.0.0.1:3000`:

```bash
systemctl status jurnal-guru
systemctl restart jurnal-guru
journalctl -u jurnal-guru -f
```

Dari komputer Anda, buka lewat SSH tunnel:

```bash
ssh -L 3000:localhost:3000 root@43.157.205.128
```

Lalu buka `http://localhost:3000`.

## Akun awal

- Admin: `admin@sekolah.id` / `admin123` (dari `.env.local`)
- Ganti password admin lewat menu akun → **Ubah Password** setelah login pertama.
- Tambahkan akun guru lewat halaman **Guru** (menu khusus admin).

## Struktur singkat

```
src/app/login            halaman login + server action
src/app/(app)/           halaman terproteksi: dashboard, schedules, attendance, journals,
                         assessments, reports, teachers, master data
src/components/          app shell, tabel, form, dialog, filter (shadcn/ui)
src/lib/db/              koneksi Neon + skema Drizzle
src/lib/auth.ts          session cookie (jose + bcrypt)
src/lib/queries.ts       query guru & statistik
scripts/seed.mjs         seed admin
package.json             db:push, db:seed, typecheck
```
