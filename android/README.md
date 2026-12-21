# Jurnal Guru: Aplikasi Android Native

Aplikasi Android **native penuh** (bukan WebView) untuk Jurnal Guru. Semua layar
dan transaksi dibuat dengan komponen Android bawaan (Java murni, tanpa
AndroidX/WebView) dan memanggil REST API server di
`https://jurnal.bethari.my.id/api/mobile` (kontrak lengkap:
`docs/mobile-api.md`).

## Spesifikasi

- Package: `id.my.bethari.jurnal`
- Nama aplikasi: **Jurnal Guru**, versi `2.8.1` (versionCode 11)
- minSdk 26 (Android 8.0+), targetSdk 34, compileSdk 35
- Java murni + `org.json` + `HttpURLConnection`; tanpa dependency eksternal
- Tampilan mengikuti DESIGN.md: petrol `#0F4F5C`, netral hangat `#F6F4EF`,
  header tabel `#C8E3EA`, kartu putih, radius 6-12dp, tanpa gradien/emoji
- UI 2.2: top bar berikon, kartu sapaan di Dashboard, kartu statistik berwarna,
  menu grid kartu berikon dengan lima keluarga aksen modul, dialog menu berikon,
  empty/error state berikon, serta polish kartu/tombol/input/form

## Fitur native

- **Login** email + password (token Bearer disimpan di SharedPreferences,
  auto-logout saat 401, akun nonaktif ditolak).
- **Dashboard**: 5 kartu statistik (Guru aktif / Jurnal hari ini / Jurnal bulan
  ini / Total jurnal / Dengan penilaian / Tanpa penilaian sesuai role), menu
  semua modul, daftar Jurnal Terbaru.
- **Jadwal**: daftar + filter kelas, tambah/edit/hapus (admin) dengan pilihan
  hari, jam ke, jam mulai/selesai, mapel, kelas, guru; guru melihat jadwalnya.
- **Kehadiran**: bagian **Jadwal Hari Ini** menampilkan jadwal yang jatuh pada
  hari ini (Asia/Jakarta, difilter role dan kelas), status Sudah/Belum diisi,
  dan tombol Isi/Edit Kehadiran; daftar sesi dengan filter tanggal & kelas +
  pagination.  Form per sesi berisi semua siswa dengan tombol singkat
  **H/S/I/A** (Hadir, Sakit, Izin, Alpa), tombol "Semua Hadir",
  simpan bulk.
- **Jurnal Harian**: daftar dengan filter tanggal & kelas + pagination;
  tambah/edit jurnal (pilih jadwal & tanggal, materi, switch Ada penilaian,
  jenis penilaian sesuai mapel, nilai 0–100 per siswa, kosong = tidak dinilai).
- **Penilaian**: tab **Daftar Nilai** (5 kartu statistik, daftar penilaian,
  tombol Isi Nilai), tab **Rekap Nilai** (tabel per kelas: nama siswa ×
  kolom penilaian + rata-rata, bisa digeser horizontal), dan tab **Nama
  Penilaian** (admin: buat/edit/hapus nama penilaian dan hubungkan ke bobot
  nilai; nama yang sudah dipakai di jurnal tidak bisa dipindah bobot/dihapus).
- **Jurnal Harian** saat Ada penilaian: pilih **Bobot Nilai** lalu pilih
  **Nama Penilaian** milik bobot itu; daftar penilaian, laporan, dan rekap
  menampilkan nama penilaian (contoh Quiz 1), bukan hanya nama bobot.
- **Master Data (admin)**:
  - **Siswa**: cari nama/NIS, filter kelas, pagination, tambah/edit/hapus.
  - **Kelas**: daftar + jumlah siswa + wali kelas, tambah/edit/hapus.
  - **Mapel**: tambah/edit/hapus.
  - **Bobot Nilai**: filter mapel, total bobot per mapel, tambah/edit/hapus.
  - **Guru**: cari, pagination, tambah akun, reset password, aktif/nonaktif.
- **Laporan (admin)**: filter kelas & tanggal, 5 kartu ringkasan, rekap
  kehadiran per siswa (tabel), rekap jurnal, rekap nilai per siswa.
- Dialog konfirmasi hapus/nonaktif, DatePicker/TimePicker, loading overlay,
  pesan error jaringan; semua operasi jaringan di thread pool.

Tidak termasuk di APK native: import Excel massal (siswa/kelas) dan ubah
password akun sendiri, keduanya masih tersedia di web.

## Keputusan UI 2.3

Dial: ENERGY 1 / RHYTHM 2 / MOTION 1. Bahasa visual mengikuti DESIGN.md
(petrol, netral hangat, tanpa gradien/emoji).

- Top bar ikon: tombol kembali dan menu selalu terjangkau tanpa teks yang
  memenuhi layar kecil; ikon punya content description.
- Kartu sapaan petrol: satu focal point di Dashboard, memisahkan identitas
  akun dari data.
- Grid menu 2 kolom berikon: setiap modul punya ikon yang relevan
  (kalender untuk Jadwal, buku untuk Jurnal, kartu untuk Penilaian, grafik
  untuk Laporan) sehingga modul lebih cepat dipindai daripada daftar teks.
- Warna modul 2.2: lima keluarga aksen (petrol, kunyit, hijau, biru, terakota)
  hanya untuk tile ikon modul dan latar kartu statistik. Latar halaman, tombol,
  dan top bar tetap petrol/netral. Ini pengecualian terbatas permintaan pemilik
  produk agar UI lebih berwarna, bukan rainbow per data. Setiap pasangan
  aksen/latar diukur 4,6:1 atau lebih untuk ikon dan teks.
- Kartu statistik berikon: angka utama lebih menonjol, ikon memetakan metrik
  ke modul asalnya.
- Radius kartu 12dp, tombol 8dp, input 10dp, badge 6dp: hierarki bentuk,
  bukan pill seragam.
- Empty/error state berikon: keadaan kosong dan gagal dikenali sebelum
  membaca teks, dengan aksi Coba lagi yang jelas.
- Semua ikon adalah vector drawable 24dp yang di-tint runtime, tanpa aset
  gambar eksternal.
- Kehadiran 2.3: kartu Jadwal Hari Ini memakai data `todaySchedules` dari
  `GET /api/mobile/attendance`, sehingga guru dan admin bisa membuat presensi
  baru dari jadwal hari ini tanpa harus menunggu data dari web. Setelah simpan,
  layar Kehadiran dimuat ulang dan status berubah menjadi Sudah diisi.
- Kehadiran 2.4: status per siswa memakai empat tombol ringkas 44x44dp
  (`H/S/I/A`, teks 12sp) alih-alih dropdown; warna status sama dengan badge
  web (hijau, kuning, biru, merah). Kontras teks terukur 5,93:1 sampai 7,04:1.
- Tipografi 2.5: seluruh aplikasi memakai **Google Sans** (Regular 400,
  Medium 500, Bold 700; berkas TTF di `res/font/`, keluarga yang sama dengan
  font web Google Sans Flex sehingga tampilan Android dan web konsisten).
  Judul halaman dan angka utama memakai Bold; judul bagian, label, tombol,
  badge, dan header tabel memakai Medium; isi memakai Regular. Teks memakai
  `includeFontPadding=false` dan line spacing 1.14 supaya baris lebih rapat dan
  rapi. Spinner memakai adapter font sendiri dengan ikon chevron kanan.
- Tata letak 2.5: kartu statistik dan menu diberi padding, tinggi minimum, serta
  jarak antar-bagian yang lebih lega; tab Penilaian memakai tombol tab ringkas
  44dp agar tiga tab muat dalam satu baris; input, spinner, dan pemilih
  tanggal/jam diseragamkan (radius 10dp, tinggi 50dp).
- Tata letak 2.6 (compact): padding halaman 16dp menjadi 12dp, padding kartu
  16dp menjadi 12dp, jarak antar-kartu 10dp menjadi 8dp, jarak antar-bagian
  22dp menjadi 14dp, top bar 64dp menjadi 56dp, kartu statistik 118dp menjadi
  92dp, kartu menu 96dp menjadi 76dp, serta input/spinner/tanggal/jam 46dp dan
  tombol utama 44dp. Target sentuh tetap minimal 44dp; ruang kosong yang tidak
  berfungsi dihapus tanpa mengurangi keterbacaan.
- Menu 2.7: Beranda dan dialog Menu memakai grid 4 kolom dalam satu kartu
  putih, ikon di dalam lingkaran biru pucat 52dp, label 11sp Medium di bawah
  ikon. Admin melihat 8 item (Kehadiran, Jadwal, Jurnal, Penilaian, Siswa,
  Kelas, Laporan, Semua Fitur); guru melihat 4 item utama. "Semua Fitur"
  membuka dialog menu lengkap dengan pola grid yang sama.
- Tata letak 2.8: statistik ditata dalam satu kartu dengan pemisah tipis,
  daftar data memakai baris konsisten (lingkaran ikon, judul, subjudul,
  chevron), dan hero beranda menampilkan jadwal berikutnya plus tombol cepat
  "Isi jurnal" dan "Isi kehadiran".
- Filter 2.8.1: halaman Jurnal default menampilkan jurnal hari ini; filter
  tanggal disembunyikan di belakang tombol `Filter`.

## Build

Prasyarat: JDK 17 (`java`, `javac`, `keytool`) dan Android SDK berisi
`platforms/android-35/android.jar` + `build-tools` (aapt2, d8, zipalign,
apksigner). Di server ini SDK ada di `/opt/android-sdk`.

```bash
cd android
./build_apk.sh
```

Script menjalankan `aapt2 compile` → `aapt2 link` → `javac` → `d8` →
`zipalign` → `apksigner`. Hasil:

```
android/releases/jurnal-guru-2.7.0.apk
```

Keystore sama dengan v1 (`android/keystore/jurnal-guru.jks`, password default
`jurnal-guru-local`) sehingga APK v2 bisa dipasang menimpa aplikasi v1.
Folder `keystore/`, `build/`, `releases/` di-ignore dari git.

Gradle project tersedia di folder ini (AGP 8.7.3) bila ingin dibuka di Android
Studio.

## Instalasi

1. Kirim `jurnal-guru-2.7.0.apk` ke HP Android.
2. Buka file APK, izinkan **Instal aplikasi dari sumber ini**.
3. Buka aplikasi **Jurnal Guru** lalu login memakai akun yang sama dengan web
   (admin atau guru).
