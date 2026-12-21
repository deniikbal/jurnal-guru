# Jurnal Guru — Aplikasi Android

Aplikasi Android native shell (WebView) untuk web **Jurnal Guru**
`https://jurnal.bethari.my.id`. Semua fitur (login, jadwal, kehadiran, jurnal,
penilaian, siswa, kelas, laporan) tetap memakai web yang sudah berjalan —
perubahan di web langsung terlihat di aplikasi tanpa perlu build ulang APK.

## Spesifikasi

- Package: `id.my.bethari.jurnal`
- Nama aplikasi: **Jurnal Guru**
- Versi: `1.0.0` (versionCode 1)
- minSdk 26 (Android 8.0+), targetSdk 34, compileSdk 35
- Java murni + API Android bawaan (tanpa dependency AndroidX/Gradle library)
- Ikon adaptive (background petrol `#0F4F5C`, glyph buku putih), splash petrol

## Fitur aplikasi

- Memuat `https://jurnal.bethari.my.id` fullscreen dengan session cookie
  persisten (login tetap tersimpan selama cookie valid).
- JavaScript, DOM storage, cookie pihak ketiga aktif; hanya HTTPS (cleartext
  diblokir).
- **Upload file** dari WebView (mis. import Excel siswa/kelas) lewat pemilih
  file Android (`ACTION_GET_CONTENT`, mendukung pilih banyak file).
- **Unduh file** (mis. template import) lewat `DownloadManager` ke folder
  Download dengan cookie login ikut dikirim.
- Link ke domain lain (`mailto:`, `tel:`, situs luar) dibuka di aplikasi lain.
- Halaman error ramah saat offline + tombol **Coba Lagi**.
- Tombol Back: kembali ke halaman sebelumnya di WebView; di halaman awal tekan
  dua kali untuk keluar. Rotasi layar tidak me-reload halaman.

## Build

Prasyarat: JDK 17 (`java`, `javac`, `keytool`) dan Android SDK berisi
`platforms/android-35/android.jar` + `build-tools` (aapt2, d8, zipalign,
apksigner). Di server ini SDK sudah ada di `/opt/android-sdk`.

```bash
cd android
./build_apk.sh
```

Script manual (tanpa Gradle) menjalankan: `aapt2 compile` → `aapt2 link` →
`javac` → `d8` → `zipalign` → `apksigner`. Hasil:

```
android/releases/jurnal-guru-1.0.0.apk
```

Keystore dibuat otomatis di `android/keystore/jurnal-guru.jks` (password
default `jurnal-guru-local`, bisa diubah lewat env `KEYSTORE_PASSWORD`).
Folder `keystore/`, `build/`, dan `releases/` di-ignore dari git.

Untuk membuka di Android Studio, buka folder `android/` (Gradle project dengan
AGP 8.7.3, Java 17, tanpa dependency tambahan).

## Instalasi ke HP

1. Kirim file `jurnal-guru-1.0.0.apk` ke perangkat Android (atau unduh dari
   server).
2. Buka file APK, izinkan **Instal aplikasi dari sumber ini** bila diminta.
3. Buka aplikasi **Jurnal Guru**, login seperti biasa di web.
