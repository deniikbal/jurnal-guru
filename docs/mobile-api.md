# Mobile REST API — Jurnal Guru

Base URL: `https://jurnal.bethari.my.id/api/mobile`
Semua request/response JSON UTF-8. Auth: header `Authorization: Bearer <token>`
(token JWT HS256 dari `signSession`, payload sama dengan cookie web: userId, name,
email, role; berlaku 7 hari).

Error standard: HTTP 400/401/403/404/409/500 dengan body `{ "error": "pesan Indonesian" }`.

Peran (role) mengikuti aturan web:
- admin: akses semua data.
- guru: jadwal/kehadiran/jurnal/penilaian hanya jadwal miliknya; master data
  (kelas, siswa, mapel, bobot nilai, guru) dan laporan khusus admin.
- Akun nonaktif tidak boleh login / memakai token.

Format tanggal `YYYY-MM-DD`, jam `HH:MM`.

## Auth
- `POST /login` body `{email,password}` → `200 {token, user:{id,name,email,role}}`.
  Salah/nonaktif → `401 {"error":"Email atau password salah."}`.
- `GET /me` → `{user:{id,name,email,role}}` (401 bila token invalid/nonaktif).

## Options (untuk form & filter)
- `GET /options` → `{classes:[{id,classroom,teacherId,teacherName,studentCount}],
  subjects:[{id,mapel}],
  gradeWeights:[{id,subjectId,subjectName,name,weight}],
  teachers:[{id,name,email,isActive}],
  days:["Senin",...]}`
  classes urut natural (X 1, X 2, …); teachers urut nama; semua role boleh.

## Dashboard
- `GET /dashboard` → `{stats:{teachers,monthJournals,totalJournals,assessedJournals,todayJournals},
  recent:[{id,date,hari,jamKe,mapel,classroom,teacherName,materi,hasAssessment,assessmentName,assessmentWeight}]}`
  `teachers` = jumlah guru aktif (admin; guru = 0). recent 6 jurnal terbaru (guru: miliknya).

## Master data (admin; kecuali disebut)
### Kelas
- `GET /classes?page=1&pageSize=10&q=` → `{items:[{id,classroom,teacherId,teacherName,studentCount}], total,page,totalPages,pageSize}`
- `POST /classes` body `{classroom, teacherId?}` → `{item}` (validasi nama unik).
- `PUT /classes/{id}` body `{classroom, teacherId?}` → `{item}`.
- `DELETE /classes/{id}` → `{ok:true}` (tolak 409 bila masih ada siswa / dipakai jadwal bila web menolak).

### Siswa
- `GET /students?page=1&pageSize=10&classroomId=&q=` → `{items:[{id,name,gender,nis,classroomId,classroomName,createdAt,updatedAt}],
  total,page,totalPages,pageSize,stats:{total,male,female,classes}}` (urut kelas natural lalu nama; filter classroomId opsional).
- `POST /students` body `{name,gender:"L"|"P",nis,classroomId}` → `{item}` (NIS unik).
- `PUT /students/{id}` body sama → `{item}`.
- `DELETE /students/{id}` → `{ok:true}`.

### Mapel
- `GET /subjects` → `{items:[{id,mapel}]}`
- `POST /subjects` `{mapel}` → `{item}`.
- `PUT /subjects/{id}` `{mapel}` → `{item}`.
- `DELETE /subjects/{id}` → `{ok:true}`.

### Bobot Nilai
- `GET /grade-weights?subjectId=` → `{items:[{id,subjectId,subjectName,name,weight}], subjects:[...]}`
- `POST /grade-weights` `{subjectId,name,weight}` → `{item}`.
- `PUT /grade-weights/{id}` body sama → `{item}`.
- `DELETE /grade-weights/{id}` → `{ok:true}`.
  Validasi: nama unik per mapel, total bobot mapel ≤ 100%, weight 0.01–100.

### Nama Penilaian (admin)
- `GET /assessment-names?mapelId=` → `{items:[{id,name,gradeWeightId,weightName,weight,mapel,used}],
  weights:[{id,subjectId,mapel,name,weight}]}`
  (items = katalog nama penilaian, used = jumlah jurnal yang memakai nama ini; weights = semua bobot nilai
  untuk pilihan saat membuat/mengubah nama penilaian).
- `POST /assessment-names` `{name,gradeWeightId}` → 201 `{item:{id,name,gradeWeightId}}`.
- `PUT /assessment-names/{id}` `{name,gradeWeightId}` → `{item}`; bobot tidak bisa dipindah bila `used > 0`.
- `DELETE /assessment-names/{id}` → `{ok:true}`; ditolak 409 bila masih dipakai di jurnal.
  Validasi: nama 2–80 karakter, unik per bobot (case-insensitive).

### Guru (admin)
- `GET /teachers?page=1&pageSize=10&q=` → `{items:[{id,name,email,isActive,createdAt}],
  total,page,totalPages,pageSize,stats:{active,inactive,schoolEmail,waliKelas}}` (urut nama A–Z case-insensitive).
- `POST /teachers` `{name,email,password}` → `{item}` (email unik, role guru).
- `POST /teachers/{id}/reset-password` `{newPassword}` → `{ok:true}`.
- `POST /teachers/{id}/toggle` → `{ok:true, isActive}` (tidak bisa menonaktifkan diri sendiri).

## Jadwal
- `GET /schedules?classroomId=&teacherId=` → `{items:[{id,hari,jamKe,jamMulai,jamSelesai,mapelId,mapel,classroomId,classroom,teacherId,teacherName}]}`
  guru → hanya jadwal sendiri; admin semua. Urut hari (Senin..Minggu), jamKe, kelas natural.
- `POST /schedules` (admin) `{hari,jamKe,jamMulai,jamSelesai,mapelId,classroomId,teacherId?}` → `{item}`.
- `PUT /schedules/{id}` (admin) body sama → `{item}`.
- `DELETE /schedules/{id}` (admin) → `{ok:true}`.
  Validasi bentrok slot (hari+jamKe+kelas), jamSelesai > jamMulai, jamKe 1–10.

## Kehadiran (admin & guru; guru hanya jadwal sendiri)
- `GET /attendance?from=&to=&classroomId=&page=1&pageSize=10` → `{stats:{total,sessions,hadir,sakit,izin,alpa},
  items:[{scheduleId,date,hari,jamKe,jamMulai,jamSelesai,mapel,classroom,teacherName,total,hadir,sakit,izin,alpa}],
  todayDate, todayHari,
  todaySchedules:[{scheduleId,jamKe,jamMulai,jamSelesai,mapel,classroom,teacherName,filled}],
  total,page,totalPages,pageSize}` (total = jumlah sesi unik).
  `todaySchedules` = jadwal yang hari-nya sama dengan hari ini (Asia/Jakarta), sudah difilter role dan
  `classroomId`; `filled` = jumlah siswa yang presensinya sudah tersimpan untuk tanggal `todayDate`.
  Dipakai untuk menampilkan kartu "Jadwal Hari Ini" dan tombol Isi/Edit Kehadiran.
- `GET /attendance/session?scheduleId=&date=` → `{schedule:{id,hari,jamKe,jamMulai,jamSelesai,mapel,classroom,teacherName},
  date, existing:boolean, students:[{id,name,nis,status:"Hadir"|"Sakit"|"Izin"|"Alpa",notes}]}`
  (semua siswa kelas urut nama; default Hadir bila belum ada presensi).
- `POST /attendance/session` `{scheduleId,date,records:[{studentId,status,notes?}]}` → `{ok:true}`.
  Upsert per siswa; dicatat recordedBy = user login; hanya siswa kelas jadwal.

## Jurnal Harian & Penilaian
- `GET /journals?from=&to=&classroomId=&page=1&pageSize=10` → `{stats:{total,withAssessment,withoutAssessment,totalNilai,averageScore},
  items:[{id,scheduleId,date,hari,jamKe,jamMulai,jamSelesai,mapel,classroom,teacherName,materi,hasAssessment,
  assessmentName,assessmentType,assessmentWeight,jumlahSiswa,rataRata}], total,page,totalPages,pageSize}`.
- `GET /journals/session?scheduleId=&date=` → `{schedule:{id,hari,jamKe,jamMulai,jamSelesai,mapel,classroom,teacherName},
  date, journal:{id,materi,hasAssessment,gradeWeightId,assessmentNameId}|null,
  students:[{id,name,nis,score:number|null}],
  gradeWeights:[{id,name,weight}], assessmentNames:[{id,gradeWeightId,name}]}`
  (gradeWeights = bobot mapel jadwal; assessmentNames = nama penilaian di bawah bobot mapel itu).
- `POST /journals/session` body `{scheduleId,date,materi,hasAssessment,gradeWeightId?,assessmentNameId?,scores:[{studentId,score}]}` → `{ok:true, journalId}`
  (logika sama dengan saveJournal web: validasi materi min 3 char, bila hasAssessment wajib gradeWeightId & minimal 1 nilai 0–100;
  bila assessmentNameId dikirim wajib milik gradeWeightId; bila tidak dikirim, nama penilaian lama dipertahankan saat bobot sama;
  simpan jurnal + nilai dengan db.batch upsert per siswa; nilai kosong/tidak dikirim = tidak dinilai).
- `GET /assessments?from=&to=&classroomId=&mapelId=&page=1&pageSize=10` → `{stats:{total,studentsScored,averageScore,highestScore,lowestScore},
  items:[{id:journalId,scheduleId,date,hari,jamKe,jamMulai,jamSelesai,mapel,classroom,teacherName,materi,
  assessmentName,weightName,weight,jumlah,tertinggi,terendah,rata}], total,page,totalPages,pageSize}`
  (penilaian = jurnal hasAssessment dengan minimal 1 nilai; guru hanya jadwalnya).
- `GET /assessments/entry?journalId=` → `{journal:{id,title,mapel,classroom,date,hari,jamKe,jamMulai,jamSelesai,assessmentName,weightName,weight},
  students:[{id,name,nis,score:number|null}]}` (hanya siswa kelas jadwal; urut nama).
- `POST /assessments/entry` `{journalId,scores:[{studentId,score}]}` → `{ok:true}` (validasi 0–100, minimal 1 nilai;
  db.batch upsert + hapus nilai siswa yang dikosongkan).
- `GET /assessments/rekap?from=&to=&classroomId=&mapelId=` → `{sections:[{classId,classroom,
  columns:[{journalId,label,group,weight,date,mapel,assessmentName,weightName}],
  rows:[{studentId,name,scores:[number|null,...],average:number|null}]}]}`
  (columns urut jenis penilaian bobot desc/nama, lalu tanggal/jam; label = nama penilaian, fallback nomor urut; rows semua siswa kelas urut nama).
- `GET /reports?from=&to=&classroomId=` (admin) → `{classes:[...], selectedClassId, from, to,
  summary:{attendancePercent,totalAttendance,totalHadir,journalCount,journalsWithAssessment,
  assessmentCount,jenisPenilaian,averageScore,scoreCount,studentCount},
  attendance:[{studentId,name,hadir,sakit,izin,alpa,total,percent}],
  journals:[{id,date,hari,jamKe,jamMulai,jamSelesai,mapel,teacherName,materi,hasAssessment,assessmentName,weightName,weight,jumlah,rata}],
  rekap:{columns:[{journalId,label,group,weight,date,mapel,assessmentName,weightName}],
  rows:[{studentId,name,scores:[number|null,...],average:number|null}]}}`.
  Bila classroomId kosong → kelas pertama natural. `reports` memakai data yang sama seperti halaman `/reports`.

## Catatan implementasi backend
- Boleh menambah file helper di `src/lib/api-*.ts`; jangan mengubah perilaku halaman web yang ada.
- Pakai `verifySession` dari `src/lib/session-token.ts`; cek ulang user di DB (aktif + role) tiap request.
- Wajib `tsc --noEmit`, `npm run lint`, `npm run build`, `systemctl restart jurnal-guru` setelah selesai.
- Uji endpoint dengan curl ke https://jurnal.bethari.my.id/api/mobile/...; login admin@sekolah.id / admin123.
- Uji tulis (create/update/delete) WAJIB memakai data sementara berawalan "Uji Mobile" dan hapus kembali;
  jangan mengubah 603 siswa, 53 guru, 14 kelas yang sudah ada.
