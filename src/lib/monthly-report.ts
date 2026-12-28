import { jsPDF } from "jspdf";
import { and, asc, avg, count, eq, gte, lte, or, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  assessmentNames,
  assessments,
  attendances,
  classes,
  gradeWeights,
  journals,
  schedules,
  subjects,
  users,
} from "@/lib/db/schema";
import { formatPercent, todayISO } from "@/lib/format";

const MONTH_NAMES = [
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

const HARI_ORDER = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
];

const shortDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const longDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDateShortID(date: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return shortDateFormatter.format(parsed);
}

export function formatDateLongID(date: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return longDateFormatter.format(parsed);
}

export function currentMonth(timeZone = "Asia/Jakarta") {
  return todayISO(timeZone).slice(0, 7);
}

export function normalizeMonth(value?: string | null) {
  if (value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return value;
  return currentMonth();
}

export function monthInfo(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const start = `${month}-01`;
  const end = `${month}-${String(lastDay).padStart(2, "0")}`;
  const label = `${MONTH_NAMES[monthNumber - 1]} ${year}`;
  return { start, end, label };
}

function formatNumberID(value: number, digits = 1) {
  return value.toFixed(digits).replace(".", ",");
}

function minutesOf(time: string) {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export type MonthlyJournalRow = {
  id: string;
  date: string;
  hari: string;
  jamKe: number;
  jamMulai: string;
  jamSelesai: string;
  mapel: string;
  classroom: string | null;
  materi: string;
  hasAssessment: boolean;
  assessmentName: string | null;
  weightName: string | null;
  weight: number | null;
  jumlah: number;
  rata: number | null;
};

export type MonthlyAttendanceClassRow = {
  classroom: string;
  sesi: number;
  Hadir: number;
  Sakit: number;
  Izin: number;
  Alpa: number;
  total: number;
  percent: number | null;
};

export type MonthlyScheduleRow = {
  hari: string;
  jamKe: number;
  jamMulai: string;
  jamSelesai: string;
  mapel: string;
  classroom: string | null;
};

export type MonthlyReportData = {
  month: string;
  periodLabel: string;
  start: string;
  end: string;
  printedAt: string;
  teacher: { id: string; name: string; email: string; role: string };
  waliKelas: string[];
  journals: MonthlyJournalRow[];
  attendance: {
    byClass: MonthlyAttendanceClassRow[];
    totals: { Hadir: number; Sakit: number; Izin: number; Alpa: number; total: number };
    percent: number | null;
    sessions: number;
  };
  schedules: MonthlyScheduleRow[];
  summary: {
    totalJournals: number;
    journalsWithAssessment: number;
    scoreTotal: number;
    averageScore: number | null;
    classesTaught: string[];
    mapelTaught: string[];
    weeklySessions: number;
    weeklyHours: number;
  };
};

export async function getMonthlyReportData(
  teacherId: string,
  monthInput?: string | null,
): Promise<MonthlyReportData | null> {
  const month = normalizeMonth(monthInput);
  const { start, end, label } = monthInfo(month);

  const teacherRows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, teacherId))
    .limit(1);
  const teacher = teacherRows[0];
  if (!teacher) return null;

  const attendanceWhere = and(
    gte(attendances.date, start),
    lte(attendances.date, end),
    or(
      eq(schedules.teacherId, teacherId),
      eq(attendances.recordedBy, teacherId),
    ),
  );

  const [
    waliRows,
    journalRowsRaw,
    attendanceRows,
    sessionClassRows,
    sesiRows,
    scheduleRows,
  ] = await Promise.all([
    db
      .select({ classroom: classes.classroom })
      .from(classes)
      .where(eq(classes.teacherId, teacherId)),
    db
      .select({
        id: journals.id,
        date: journals.date,
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapel: subjects.mapel,
        classroom: classes.classroom,
        materi: journals.materi,
        hasAssessment: journals.hasAssessment,
        assessmentName: assessmentNames.name,
        weightName: gradeWeights.name,
        weight: gradeWeights.weight,
        jumlah: count(assessments.id),
        rata: avg(assessments.score),
      })
      .from(journals)
      .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .leftJoin(classes, eq(schedules.classroomId, classes.id))
      .leftJoin(gradeWeights, eq(journals.gradeWeightId, gradeWeights.id))
      .leftJoin(assessmentNames, eq(journals.assessmentNameId, assessmentNames.id))
      .leftJoin(assessments, eq(assessments.journalId, journals.id))
      .where(
        and(
          eq(journals.teacherId, teacherId),
          gte(journals.date, start),
          lte(journals.date, end),
        ),
      )
      .groupBy(
        journals.id,
        schedules.id,
        subjects.id,
        classes.id,
        gradeWeights.id,
        assessmentNames.id,
      )
      .orderBy(asc(journals.date), asc(schedules.jamKe)),
    db
      .select({
        classroom: classes.classroom,
        status: attendances.status,
        jumlah: count(),
      })
      .from(attendances)
      .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
      .leftJoin(classes, eq(schedules.classroomId, classes.id))
      .where(attendanceWhere)
      .groupBy(classes.classroom, attendances.status),
    db
      .select({
        classroom: classes.classroom,
        sesi: sql<number>`count(distinct (${attendances.scheduleId}, ${attendances.date}))::int`,
      })
      .from(attendances)
      .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
      .leftJoin(classes, eq(schedules.classroomId, classes.id))
      .where(attendanceWhere)
      .groupBy(classes.classroom),
    db
      .select({
        total: sql<number>`count(distinct (${attendances.scheduleId}, ${attendances.date}))::int`,
      })
      .from(attendances)
      .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
      .where(attendanceWhere),
    db
      .select({
        hari: schedules.hari,
        jamKe: schedules.jamKe,
        jamMulai: schedules.jamMulai,
        jamSelesai: schedules.jamSelesai,
        mapel: subjects.mapel,
        classroom: classes.classroom,
      })
      .from(schedules)
      .innerJoin(subjects, eq(schedules.mapelId, subjects.id))
      .leftJoin(classes, eq(schedules.classroomId, classes.id))
      .where(eq(schedules.teacherId, teacherId))
      .orderBy(asc(schedules.jamKe)),
  ]);

  const journalsList: MonthlyJournalRow[] = journalRowsRaw.map((row) => ({
    id: row.id,
    date: row.date,
    hari: row.hari,
    jamKe: row.jamKe,
    jamMulai: row.jamMulai.slice(0, 5),
    jamSelesai: row.jamSelesai.slice(0, 5),
    mapel: row.mapel,
    classroom: row.classroom ?? null,
    materi: row.materi,
    hasAssessment: row.hasAssessment,
    assessmentName: row.assessmentName ?? null,
    weightName: row.weightName ?? null,
    weight: row.weight != null ? Number(row.weight) : null,
    jumlah: Number(row.jumlah),
    rata: row.rata != null ? Number(row.rata) : null,
  }));

  type AttendanceBuckets = {
    Hadir: number;
    Sakit: number;
    Izin: number;
    Alpa: number;
  };
  const classBuckets = new Map<string, AttendanceBuckets>();
  const totals: AttendanceBuckets = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
  for (const row of attendanceRows) {
    const key = row.classroom ?? "Tanpa kelas";
    const bucket = classBuckets.get(key) ?? {
      Hadir: 0,
      Sakit: 0,
      Izin: 0,
      Alpa: 0,
    };
    const jumlah = Number(row.jumlah);
    bucket[row.status] += jumlah;
    totals[row.status] += jumlah;
    classBuckets.set(key, bucket);
  }
  const sessionByClass = new Map<string, number>();
  for (const row of sessionClassRows) {
    sessionByClass.set(row.classroom ?? "Tanpa kelas", Number(row.sesi));
  }
  const byClass: MonthlyAttendanceClassRow[] = [...classBuckets.entries()]
    .map(([classroom, bucket]) => {
      const total = bucket.Hadir + bucket.Sakit + bucket.Izin + bucket.Alpa;
      return {
        classroom,
        sesi: sessionByClass.get(classroom) ?? 0,
        ...bucket,
        total,
        percent: total > 0 ? (bucket.Hadir / total) * 100 : null,
      };
    })
    .sort((a, b) => a.classroom.localeCompare(b.classroom, "id", { numeric: true }));

  const totalAttendance =
    totals.Hadir + totals.Sakit + totals.Izin + totals.Alpa;
  const attendancePercent =
    totalAttendance > 0 ? (totals.Hadir / totalAttendance) * 100 : null;
  const sessions = Number(sesiRows[0]?.total ?? 0);

  const schedulesList: MonthlyScheduleRow[] = scheduleRows
    .map((row) => ({
      hari: row.hari,
      jamKe: row.jamKe,
      jamMulai: row.jamMulai.slice(0, 5),
      jamSelesai: row.jamSelesai.slice(0, 5),
      mapel: row.mapel,
      classroom: row.classroom ?? null,
    }))
    .sort(
      (a, b) =>
        HARI_ORDER.indexOf(a.hari) - HARI_ORDER.indexOf(b.hari) ||
        a.jamKe - b.jamKe,
    );

  const journalsWithAssessment = journalsList.filter((j) => j.hasAssessment);
  const scoreTotal = journalsWithAssessment.reduce((acc, j) => acc + j.jumlah, 0);
  let weightedSum = 0;
  let weightedCount = 0;
  for (const row of journalsWithAssessment) {
    if (row.rata != null && row.jumlah > 0) {
      weightedSum += row.rata * row.jumlah;
      weightedCount += row.jumlah;
    }
  }
  const averageScore = weightedCount > 0 ? weightedSum / weightedCount : null;

  const classesTaught = [
    ...new Set(
      journalsList
        .map((j) => j.classroom)
        .filter((c): c is string => Boolean(c)),
    ),
  ];
  const mapelTaught = [...new Set(journalsList.map((j) => j.mapel))];

  let weeklyMinutes = 0;
  for (const s of schedulesList) {
    const diff = minutesOf(s.jamSelesai) - minutesOf(s.jamMulai);
    if (diff > 0) weeklyMinutes += diff;
  }

  return {
    month,
    periodLabel: label,
    start,
    end,
    printedAt: todayISO(),
    teacher,
    waliKelas: waliRows.map((w) => w.classroom),
    journals: journalsList,
    attendance: {
      byClass,
      totals: { ...totals, total: totalAttendance },
      percent: attendancePercent,
      sessions,
    },
    schedules: schedulesList,
    summary: {
      totalJournals: journalsList.length,
      journalsWithAssessment: journalsWithAssessment.length,
      scoreTotal,
      averageScore,
      classesTaught,
      mapelTaught,
      weeklySessions: schedulesList.length,
      weeklyHours: weeklyMinutes / 60,
    },
  };
}

/* ------------------------------------------------------------------ */
/* PDF                                                                 */
/* ------------------------------------------------------------------ */

type PdfCol = { label: string; width: number; align?: "left" | "center" | "right" };

const PETROL: [number, number, number] = [15, 79, 92];
const INK: [number, number, number] = [34, 31, 27];
const MUTED_COLOR: [number, number, number] = [101, 93, 83];
const GRID: [number, number, number] = [190, 183, 172];
const ZEBRA: [number, number, number] = [249, 248, 245];
const MARGIN = 15;
const PAGE_W = 210;
const PAGE_H = 297;
const BODY_W = PAGE_W - MARGIN * 2;

export function buildMonthlyReportPdf(data: MonthlyReportData): ArrayBuffer {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const M = MARGIN;
  const W = BODY_W;
  const PAGE_BOTTOM = PAGE_H - 16;
  const PAD_X = 1.5;
  const PAD_Y = 1.1;
  const LINE = 3.5;
  let y = M;

  const ensure = (need: number) => {
    if (y + need > PAGE_BOTTOM) {
      doc.addPage();
      y = M;
    }
  };

  const table = (
    columns: PdfCol[],
    rows: string[][],
    options?: { header?: boolean; emptyText?: string; zebra?: boolean },
  ) => {
    const fontSize = 8.5;
    const withHeader = options?.header !== false;
    const zebra = options?.zebra !== false;

    if (rows.length === 0) {
      ensure(8);
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTED_COLOR);
      doc.text(options?.emptyText ?? "Tidak ada data.", M + 0.8, y + 4);
      doc.setTextColor(...INK);
      y += 7;
      return;
    }

    const measure = (cells: string[]) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(fontSize);
      const lines = columns.map(
        (c, i) =>
          doc.splitTextToSize(
            String(cells[i] ?? "") || "-",
            c.width - PAD_X * 2,
          ) as string[],
      );
      const maxLines = Math.max(...lines.map((l) => l.length), 1);
      return { lines, height: maxLines * LINE + PAD_Y * 2 };
    };

    const drawGrid = (
      lines: string[][],
      height: number,
      fill?: [number, number, number],
      bold?: boolean,
    ) => {
      if (fill) {
        doc.setFillColor(fill[0], fill[1], fill[2]);
        doc.rect(M, y, W, height, "F");
      }
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(fontSize);
      doc.setDrawColor(...GRID);
      doc.setLineWidth(0.12);
      let x = M;
      columns.forEach((col, i) => {
        doc.rect(x, y, col.width, height);
        const align = col.align ?? "left";
        const tx =
          align === "center"
            ? x + col.width / 2
            : align === "right"
              ? x + col.width - PAD_X
              : x + PAD_X;
        lines[i]?.forEach((lineText, li) => {
          doc.text(lineText, tx, y + PAD_Y + LINE * li + LINE * 0.74, {
            align,
          });
        });
        x += col.width;
      });
      y += height;
    };

    const drawHeader = () => {
      const headerCells = columns.map((c) => c.label);
      const measured = measure(headerCells);
      doc.setTextColor(255, 255, 255);
      drawGrid(measured.lines, measured.height, PETROL, true);
      doc.setTextColor(...INK);
    };

    if (withHeader) {
      const measured = measure(columns.map((c) => c.label));
      ensure(measured.height + 4);
      drawHeader();
    }

    rows.forEach((cells, index) => {
      const measured = measure(cells);
      if (y + measured.height > PAGE_BOTTOM) {
        doc.addPage();
        y = M;
        if (withHeader) drawHeader();
      }
      drawGrid(
        measured.lines,
        measured.height,
        zebra && index % 2 === 1 ? ZEBRA : undefined,
        false,
      );
    });
    doc.setTextColor(...INK);
  };

  const sectionTitle = (text: string) => {
    ensure(14);
    y += 2.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...PETROL);
    doc.text(text, M, y + 3.4);
    doc.setTextColor(...INK);
    y += 6.4;
  };

  /* --- Kop / judul --- */
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.setTextColor(...INK);
  doc.text("SMAN 1 BANTARUJEG", PAGE_W / 2, y + 4, { align: "center" });
  doc.setFontSize(10.5);
  doc.text("LAPORAN KINERJA BULANAN GURU", PAGE_W / 2, y + 9.6, {
    align: "center",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED_COLOR);
  doc.text(`Periode ${data.periodLabel}`, PAGE_W / 2, y + 14.8, {
    align: "center",
  });
  y += 17;
  doc.setDrawColor(...PETROL);
  doc.setLineWidth(0.7);
  doc.line(M, y, M + W, y);
  doc.setDrawColor(...GRID);
  doc.setLineWidth(0.2);
  doc.line(M, y + 1.3, M + W, y + 1.3);
  y += 5.5;

  /* --- Identitas --- */
  const roleLine =
    data.teacher.role === "admin" ? "Administrator" : "Guru";
  const ident: [string, string][] = [
    ["Nama Guru", data.teacher.name],
    ["Email", data.teacher.email],
    [
      "Peran",
      data.waliKelas.length > 0
        ? `${roleLine} · Wali Kelas ${data.waliKelas.join(", ")}`
        : roleLine,
    ],
    ["Periode Laporan", data.periodLabel],
    ["Tanggal Cetak", formatDateLongID(data.printedAt)],
  ];
  doc.setFontSize(8.8);
  for (const [key, value] of ident) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED_COLOR);
    doc.text(key, M, y + 3);
    doc.text(":", M + 30, y + 3);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    const valueLines = doc.splitTextToSize(value, W - 34) as string[];
    doc.text(valueLines, M + 33, y + 3, { lineHeightFactor: 1.25 });
    y += Math.max(1, valueLines.length) * 4.4 + 0.4;
  }
  y += 2;

  /* --- A. Ringkasan --- */
  sectionTitle("A. Ringkasan Kinerja");
  const s = data.summary;
  const a = data.attendance;
  const attendanceLine =
    a.totals.total > 0
      ? `${a.totals.total} presensi · Hadir ${a.totals.Hadir} (${formatPercent(
          a.percent ?? 0,
        )}) · Sakit ${a.totals.Sakit} · Izin ${a.totals.Izin} · Alpa ${
          a.totals.Alpa
        }`
      : "Belum ada presensi pada periode ini";
  const summaryRows: string[][] = [
    [
      "Jurnal mengajar tercatat",
      s.totalJournals > 0
        ? `${s.totalJournals} jurnal`
        : "Belum ada jurnal pada periode ini",
    ],
    [
      "Jurnal dengan penilaian",
      s.totalJournals > 0
        ? `${s.journalsWithAssessment} dari ${s.totalJournals} jurnal (${formatPercent(
            (s.journalsWithAssessment / s.totalJournals) * 100,
          )})`
        : "-",
    ],
    [
      "Nilai siswa tercatat",
      s.scoreTotal > 0 && s.averageScore != null
        ? `${s.scoreTotal} nilai · rata-rata ${formatNumberID(s.averageScore)}`
        : "Belum ada nilai pada periode ini",
    ],
    [
      "Sesi presensi dilaksanakan",
      a.sessions > 0 ? `${a.sessions} sesi` : "Belum ada sesi presensi",
    ],
    ["Kehadiran siswa", attendanceLine],
    [
      "Kelas yang diajar",
      s.classesTaught.length > 0 ? s.classesTaught.join(", ") : "-",
    ],
    [
      "Mata pelajaran",
      s.mapelTaught.length > 0 ? s.mapelTaught.join(", ") : "-",
    ],
    [
      "Beban mengajar mingguan",
      s.weeklySessions > 0
        ? `${s.weeklySessions} jadwal · ${formatNumberID(s.weeklyHours)} jam per minggu`
        : "Belum ada jadwal",
    ],
    ["Wali kelas", data.waliKelas.length > 0 ? data.waliKelas.join(", ") : "-"],
  ];
  table(
    [
      { label: "Aspek", width: 62 },
      { label: "Keterangan", width: W - 62 },
    ],
    summaryRows,
    { header: false, zebra: true },
  );

  /* --- B. Rincian jurnal --- */
  sectionTitle("B. Rincian Jurnal Mengajar");
  table(
    [
      { label: "No", width: 8, align: "center" },
      { label: "Tanggal", width: 17 },
      { label: "Jam ke", width: 12, align: "center" },
      { label: "Mapel", width: 27 },
      { label: "Kelas", width: 18 },
      { label: "Materi", width: 55 },
      { label: "Penilaian", width: W - 8 - 17 - 12 - 27 - 18 - 55 },
    ],
    data.journals.map((row, index) => {
      let penilaian = "-";
      if (row.hasAssessment) {
        const jenis = row.assessmentName ?? row.weightName ?? "Penilaian";
        const bobot = row.weight != null ? ` (${row.weight}%)` : "";
        const dinilai =
          row.jumlah > 0
            ? `${row.jumlah} siswa`
            : "belum dinilai";
        const rata = row.rata != null ? ` · rata ${formatNumberID(row.rata)}` : "";
        penilaian = `${jenis}${bobot} · ${dinilai}${rata}`;
      }
      return [
        String(index + 1),
        formatDateShortID(row.date),
        String(row.jamKe),
        row.mapel,
        row.classroom ?? "-",
        row.materi,
        penilaian,
      ];
    }),
    { emptyText: "Belum ada jurnal mengajar pada periode ini." },
  );

  /* --- C. Kehadiran --- */
  sectionTitle("C. Rekap Kehadiran Siswa per Kelas");
  table(
    [
      { label: "Kelas", width: 44 },
      { label: "Sesi", width: 16, align: "center" },
      { label: "Hadir", width: 22, align: "center" },
      { label: "Sakit", width: 20, align: "center" },
      { label: "Izin", width: 20, align: "center" },
      { label: "Alpa", width: 20, align: "center" },
      { label: "% Hadir", width: W - 44 - 16 - 22 - 20 - 20 - 20, align: "right" },
    ],
    [
      ...a.byClass.map((row) => [
        row.classroom,
        String(row.sesi),
        String(row.Hadir),
        String(row.Sakit),
        String(row.Izin),
        String(row.Alpa),
        row.percent != null ? formatPercent(row.percent) : "-",
      ]),
      ...(a.byClass.length > 0
        ? [
            [
              "Total",
              String(a.sessions),
              String(a.totals.Hadir),
              String(a.totals.Sakit),
              String(a.totals.Izin),
              String(a.totals.Alpa),
              a.percent != null ? formatPercent(a.percent) : "-",
            ],
          ]
        : []),
    ],
    { emptyText: "Belum ada presensi siswa pada periode ini." },
  );
  /* --- D. Penilaian --- */
  sectionTitle("D. Rekap Penilaian");
  const assessmentRows = data.journals
    .filter((j) => j.hasAssessment)
    .map((row, index) => [
      String(index + 1),
      formatDateShortID(row.date),
      row.mapel,
      row.classroom ?? "-",
      row.assessmentName ?? row.weightName ?? "Penilaian",
      row.weight != null ? `${row.weight}%` : "-",
      row.jumlah > 0 ? String(row.jumlah) : "-",
      row.rata != null ? formatNumberID(row.rata) : "-",
    ]);
  table(
    [
      { label: "No", width: 8, align: "center" },
      { label: "Tanggal", width: 17 },
      { label: "Mapel", width: 28 },
      { label: "Kelas", width: 18 },
      { label: "Jenis Penilaian", width: W - 8 - 17 - 28 - 18 - 15 - 17 - 17 },
      { label: "Bobot", width: 15, align: "center" },
      { label: "Dinilai", width: 17, align: "center" },
      { label: "Rata-rata", width: 17, align: "right" },
    ],
    assessmentRows,
    { emptyText: "Belum ada penilaian pada periode ini." },
  );
  if (assessmentRows.length > 0) {
    ensure(8);
    y += 2.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(
      `Total ${s.scoreTotal} nilai dari ${s.journalsWithAssessment} penilaian` +
        (s.averageScore != null
          ? ` · rata-rata keseluruhan ${formatNumberID(s.averageScore)}`
          : ""),
      M,
      y + 2,
    );
    y += 6;
  }

  /* --- E. Beban mengajar --- */
  sectionTitle("E. Beban Mengajar Mingguan (Jadwal)");
  table(
    [
      { label: "Hari", width: 24 },
      { label: "Jam ke", width: 15, align: "center" },
      { label: "Waktu", width: 30 },
      { label: "Mapel", width: 58 },
      { label: "Kelas", width: W - 24 - 15 - 30 - 58 },
    ],
    data.schedules.map((row) => [
      row.hari,
      String(row.jamKe),
      `${row.jamMulai}–${row.jamSelesai}`,
      row.mapel,
      row.classroom ?? "-",
    ]),
    { emptyText: "Belum ada jadwal mengajar." },
  );
  if (s.weeklySessions > 0) {
    ensure(8);
    y += 2.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(
      `Jumlah jam mengajar per minggu: ${formatNumberID(s.weeklyHours)} jam (${s.weeklySessions} jadwal).`,
      M,
      y + 2,
    );
    y += 6;
  }

  /* --- Tanda tangan --- */
  ensure(46);
  y += 8;
  const leftX = M;
  const rightX = M + 96;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text("Mengetahui,", leftX, y + 3);
  doc.text("Kepala Sekolah", leftX, y + 7.2);
  doc.text(`Bantarujeg, ${formatDateLongID(data.printedAt)}`, rightX, y + 3);
  doc.text(
    data.teacher.role === "admin"
      ? "Administrator,"
      : "Guru yang bersangkutan,",
    rightX,
    y + 7.2,
  );
  const signY = y + 31;
  doc.setFont("helvetica", "bold");
  doc.text("(..............................)", leftX, signY);
  doc.text(`(${data.teacher.name})`, rightX, signY);
  doc.setFont("helvetica", "normal");
  doc.text("NIP. ..............................", leftX, signY + 4.6);
  doc.text("NIP. ..............................", rightX, signY + 4.6);

  /* --- Footer semua halaman --- */
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...GRID);
    doc.setLineWidth(0.15);
    doc.line(M, PAGE_H - 12, M + W, PAGE_H - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_COLOR);
    doc.text(
      `Laporan Kinerja Bulanan · ${data.teacher.name} · ${data.periodLabel}`,
      M,
      PAGE_H - 8,
    );
    doc.text(`Halaman ${page} dari ${totalPages}`, M + W, PAGE_H - 8, {
      align: "right",
    });
  }

  return doc.output("arraybuffer");
}

export function monthlyReportPdfFilename(data: MonthlyReportData) {
  const name = data.teacher.name.replace(/[^\w .-]/g, "").trim().replace(/\s+/g, "_");
  return `Laporan-Kinerja-${name}-${data.month}.pdf`;
}
