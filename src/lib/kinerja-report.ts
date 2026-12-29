import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import { and, asc, count, eq, gte, inArray, lte, or, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  attendances,
  classes,
  journalPhotos,
  journals,
  kinerjaSettings,
  schedules,
  students,
  subjects,
} from "@/lib/db/schema";
import { formatDateLongID, monthInfo, normalizeMonth } from "@/lib/monthly-report";

export const KINERJA_TINGKAT = ["X", "XI", "XII"] as const;
export type KinerjaTingkat = (typeof KINERJA_TINGKAT)[number];

export function isKinerjaTingkat(value: string | null | undefined): value is KinerjaTingkat {
  return !!value && (KINERJA_TINGKAT as readonly string[]).includes(value);
}

export function normalizeTingkat(value: string | null | undefined): KinerjaTingkat {
  return isKinerjaTingkat(value) ? value : "X";
}

export async function getKinerjaSettings(userId: string) {
  const rows = await db
    .select()
    .from(kinerjaSettings)
    .where(eq(kinerjaSettings.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

export type KinerjaPdfKegiatan = {
  date: string;
  tanggal: string;
  uraian: string;
  kelas: string;
  bukti: string;
};

export type KinerjaReportData = {
  month: string;
  monthNumber: number;
  year: number;
  monthName: string;
  monthLabel: string;
  bulanKe: number;
  teacherName: string;
  teacherNip: string;
  schoolName: string;
  principalName: string;
  principalNip: string;
  mapelId: string | null;
  mapelName: string;
  tingkat: KinerjaTingkat;
  indikator: string;
  targets: { siswa: number; kualitas: number; bulan: number };
  realisasi: { siswa: number; kualitas: number | null; totalSiswa: number };
  kegiatan: KinerjaPdfKegiatan[];
  tempat: string;
  periodStartMonth: number;
  missing: string[];
};

function escapeLikeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getKinerjaReportData(params: {
  userId: string;
  userName: string;
  month?: string | null;
  mapelId?: string | null;
  tingkat?: string | null;
}): Promise<KinerjaReportData> {
  const month = normalizeMonth(params.month);
  const { start, end, label } = monthInfo(month);
  const [yearNumber, monthNumber] = month.split("-").map(Number);

  const settings = await getKinerjaSettings(params.userId);
  const teacherName = settings?.teacherName?.trim() || params.userName;
  const teacherNip = settings?.teacherNip?.trim() || "";
  const schoolName = settings?.schoolName?.trim() || "SMAN 1 Bantarujeg";
  const principalName = settings?.principalName?.trim() || "";
  const principalNip = settings?.principalNip?.trim() || "";
  const tempat = settings?.tempat?.trim() || "Bantarujeg";
  const periodStartMonth = settings?.periodStartMonth ?? 7;
  const targetSiswa = settings?.targetSiswa ?? 400;
  const targetKualitas = settings?.targetKualitas ?? 100;
  const targetBulan = settings?.targetBulan ?? 12;

  const subjectRows = await db
    .select({ id: subjects.id, mapel: subjects.mapel })
    .from(subjects)
    .orderBy(asc(subjects.mapel));
  const effectiveMapelId =
    (params.mapelId && subjectRows.some((s) => s.id === params.mapelId)
      ? params.mapelId
      : null) ??
    (settings?.mapelId && subjectRows.some((s) => s.id === settings.mapelId)
      ? settings.mapelId
      : null) ??
    subjectRows[0]?.id ??
    null;
  const mapelName =
    subjectRows.find((s) => s.id === effectiveMapelId)?.mapel ?? "";
  const tingkat = normalizeTingkat(params.tingkat ?? settings?.tingkat);

  const tingkatPattern = `^${escapeLikeRegex(tingkat)}(\\s|$)`;

  const journalRows = await db
    .select({
      id: journals.id,
      date: journals.date,
      materi: journals.materi,
      classroom: classes.classroom,
    })
    .from(journals)
    .innerJoin(schedules, eq(journals.scheduleId, schedules.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .where(
      and(
        eq(journals.teacherId, params.userId),
        gte(journals.date, start),
        lte(journals.date, end),
        effectiveMapelId ? eq(schedules.mapelId, effectiveMapelId) : undefined,
        sql`${classes.classroom} ~ ${tingkatPattern}`,
      ),
    )
    .orderBy(asc(journals.date), asc(schedules.jamKe));

  const photoCounts = new Map<string, number>();
  if (journalRows.length > 0) {
    const photoRows = await db
      .select({ journalId: journalPhotos.journalId, jumlah: count() })
      .from(journalPhotos)
      .where(
        inArray(
          journalPhotos.journalId,
          journalRows.map((j) => j.id),
        ),
      )
      .groupBy(journalPhotos.journalId);
    for (const row of photoRows) {
      photoCounts.set(row.journalId, Number(row.jumlah));
    }
  }

  const presentRows = await db
    .selectDistinct({ studentId: attendances.studentId })
    .from(attendances)
    .innerJoin(schedules, eq(attendances.scheduleId, schedules.id))
    .innerJoin(classes, eq(schedules.classroomId, classes.id))
    .where(
      and(
        gte(attendances.date, start),
        lte(attendances.date, end),
        eq(attendances.status, "Hadir"),
        effectiveMapelId ? eq(schedules.mapelId, effectiveMapelId) : undefined,
        sql`${classes.classroom} ~ ${tingkatPattern}`,
        or(eq(schedules.teacherId, params.userId), eq(attendances.recordedBy, params.userId)),
      ),
    );

  const totalRows = await db
    .select({ jumlah: count() })
    .from(students)
    .innerJoin(classes, eq(students.classroomId, classes.id))
    .where(sql`${classes.classroom} ~ ${tingkatPattern}`);
  const totalSiswa = Number(totalRows[0]?.jumlah ?? 0);

  const realisasiSiswa = presentRows.length;
  const kualitas =
    totalSiswa > 0 ? (realisasiSiswa / totalSiswa) * 100 : null;

  const kegiatan: KinerjaPdfKegiatan[] = journalRows.map((row) => {
    const foto = photoCounts.get(row.id) ?? 0;
    return {
      date: row.date,
      tanggal: formatDateLongID(row.date),
      uraian: row.materi,
      kelas: row.classroom,
      bukti: foto > 0 ? `Jurnal harian, ${foto} foto` : "Jurnal harian",
    };
  });

  const bulanKe = ((monthNumber - periodStartMonth + 12) % 12) + 1;
  const indikator =
    settings?.indikator?.trim() ||
    `Terbimbingnya Siswa Kelas ${tingkat} Mata Pelajaran ${mapelName || "(belum dipilih)"} di ${schoolName}`;

  const missing: string[] = [];
  if (!teacherNip) missing.push("NIP guru");
  if (!principalName) missing.push("Nama Kepala Sekolah");
  if (!principalNip) missing.push("NIP Kepala Sekolah");
  if (!mapelName) missing.push("Mata Pelajaran");

  return {
    month,
    monthNumber,
    year: yearNumber,
    monthName: label.split(" ")[0],
    monthLabel: label,
    bulanKe,
    teacherName,
    teacherNip,
    schoolName,
    principalName,
    principalNip,
    mapelId: effectiveMapelId,
    mapelName,
    tingkat,
    indikator,
    targets: { siswa: targetSiswa, kualitas: targetKualitas, bulan: targetBulan },
    realisasi: { siswa: realisasiSiswa, kualitas, totalSiswa },
    kegiatan,
    tempat,
    periodStartMonth,
    missing,
  };
}

/* ------------------------------------------------------------------ */
/* Word (.docx)                                                        */
/* ------------------------------------------------------------------ */

const FONT = "Arial";
const HEADER_SHADE = "D9E2F3";

const TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "808080" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "808080" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "808080" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "808080" },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "808080" },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "808080" },
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: "auto" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "auto" },
  left: { style: BorderStyle.NONE, size: 0, color: "auto" },
  right: { style: BorderStyle.NONE, size: 0, color: "auto" },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "auto" },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: "auto" },
};

function sectionHeading(text: string) {
  return new Paragraph({
    spacing: { before: 220, after: 80 },
    children: [new TextRun({ text, bold: true, size: 23, font: FONT })],
  });
}

type DocAlignment = (typeof AlignmentType)[keyof typeof AlignmentType];

function bodyParagraph(text: string, opts?: { bold?: boolean; align?: DocAlignment }) {
  return new Paragraph({
    spacing: { after: 80 },
    alignment: opts?.align,
    children: [new TextRun({ text, bold: opts?.bold, size: 22, font: FONT })],
  });
}

function textCell(
  text: string,
  options?: {
    bold?: boolean;
    shade?: string;
    width?: number;
    align?: DocAlignment;
  },
) {
  return new TableCell({
    width: options?.width
      ? { size: options.width, type: WidthType.PERCENTAGE }
      : undefined,
    shading: options?.shade
      ? { fill: options.shade, type: ShadingType.CLEAR, color: "auto" }
      : undefined,
    verticalAlign: VerticalAlign.CENTER,
    children: [
      new Paragraph({
        spacing: { after: 0 },
        alignment: options?.align,
        children: text
          .split(/\r?\n/)
          .map(
            (line, index) =>
              new TextRun({
                text: line,
                bold: options?.bold,
                size: 21,
                font: FONT,
                break: index > 0 ? 1 : undefined,
              }),
          ),
      }),
    ],
  });
}

export type KinerjaDocxEditable = {
  kendala: string;
  tindakLanjut: string;
  tempat: string;
  tanggalLaporan: string; // YYYY-MM-DD
};

function bulletLines(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\u2022]\s*/, "").trim())
    .filter(Boolean);
  if (lines.length === 0) return ["(belum diisi)"];
  return lines;
}

export async function buildKinerjaDocx(
  data: KinerjaReportData,
  editable: KinerjaDocxEditable,
): Promise<Buffer> {
  const nipGuru = data.teacherNip || "..............................";
  const nipKepsek = data.principalNip || "..............................";
  const namaKepsek = data.principalName || "(belum diisi)";
  const mapel = data.mapelName || "(belum dipilih)";

  const identitas = new Table({
    borders: TABLE_BORDERS,
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          textCell("Nama", { bold: true, width: 28 }),
          textCell(data.teacherName, { width: 72 }),
        ],
      }),
      new TableRow({
        children: [
          textCell("NIP", { bold: true, width: 28 }),
          textCell(data.teacherNip || "(belum diisi)"),
        ],
      }),
      new TableRow({
        children: [
          textCell("Unit Kerja", { bold: true, width: 28 }),
          textCell(data.schoolName),
        ],
      }),
      new TableRow({
        children: [
          textCell("Mata Pelajaran", { bold: true, width: 28 }),
          textCell(`${mapel} Kelas ${data.tingkat}`),
        ],
      }),
    ],
  });

  const realisasiKualitasText =
    data.realisasi.kualitas != null
      ? `${data.realisasi.kualitas.toFixed(2).replace(".", ",")}%`
      : "-";

  const targetRealisasi = new Table({
    borders: TABLE_BORDERS,
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          textCell("Aspek", { bold: true, shade: HEADER_SHADE, width: 15 }),
          textCell("Target", { bold: true, shade: HEADER_SHADE, width: 15 }),
          textCell("Realisasi", { bold: true, shade: HEADER_SHADE, width: 19 }),
          textCell("Keterangan", { bold: true, shade: HEADER_SHADE, width: 51 }),
        ],
      }),
      new TableRow({
        children: [
          textCell("Kuantitas"),
          textCell(`${data.targets.siswa} siswa`),
          textCell(`${data.realisasi.siswa} siswa`),
          textCell("Jumlah siswa yang terbimbing"),
        ],
      }),
      new TableRow({
        children: [
          textCell("Kualitas"),
          textCell(`${data.targets.kualitas}%`.replace(".", ",")),
          textCell(realisasiKualitasText),
          textCell("Tingkat ketersesuaian pembimbingan"),
        ],
      }),
      new TableRow({
        children: [
          textCell("Waktu"),
          textCell(`${data.targets.bulan} bulan`),
          textCell(`Bulan ke-${data.bulanKe}`),
          textCell("Ketepatan waktu sesuai jadwal"),
        ],
      }),
    ],
  });

  const kegiatanRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        textCell("Tanggal", { bold: true, shade: HEADER_SHADE, width: 20 }),
        textCell("Kegiatan", { bold: true, shade: HEADER_SHADE, width: 55 }),
        textCell("Bukti Dukung", { bold: true, shade: HEADER_SHADE, width: 25 }),
      ],
    }),
  ];
  if (data.kegiatan.length === 0) {
    kegiatanRows.push(
      new TableRow({
        children: [
          textCell("-"),
          textCell("Belum ada jurnal pada bulan terpilih."),
          textCell("-"),
        ],
      }),
    );
  } else {
    for (const item of data.kegiatan) {
      kegiatanRows.push(
        new TableRow({
          cantSplit: true,
          children: [
            textCell(item.tanggal),
            textCell(`${item.uraian} (${item.kelas})`),
            textCell(item.bukti),
          ],
        }),
      );
    }
  }
  const kegiatanTable = new Table({
    borders: TABLE_BORDERS,
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: kegiatanRows,
  });

  const kendala = bulletLines(editable.kendala);
  const tindakLanjut = bulletLines(editable.tindakLanjut);

  const signatureTable = new Table({
    borders: NO_BORDERS,
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              bodyParagraph("Mengetahui,"),
              bodyParagraph("Kepala Sekolah"),
              bodyParagraph(" "),
              bodyParagraph(" "),
              bodyParagraph(" "),
              bodyParagraph(" "),
              bodyParagraph(namaKepsek, { bold: true }),
              bodyParagraph(`NIP. ${nipKepsek}`),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              bodyParagraph(" "),
              bodyParagraph("Guru Mata Pelajaran"),
              bodyParagraph(" "),
              bodyParagraph(" "),
              bodyParagraph(" "),
              bodyParagraph(" "),
              bodyParagraph(data.teacherName, { bold: true }),
              bodyParagraph(`NIP. ${nipGuru}`),
            ],
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    styles: {
      default: {
        document: { run: { font: FONT, size: 22 } },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: "LAPORAN KINERJA BULANAN",
                bold: true,
                size: 28,
                font: FONT,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `Bulan: ${data.monthName} ${data.year}`,
                size: 22,
                font: FONT,
              }),
            ],
          }),
          sectionHeading("A. Identitas"),
          identitas,
          sectionHeading("B. Indikator Kinerja"),
          bodyParagraph(data.indikator),
          sectionHeading("C. Target dan Realisasi"),
          targetRealisasi,
          sectionHeading("D. Uraian Kegiatan"),
          kegiatanTable,
          sectionHeading("E. Kendala"),
          ...kendala.map((line) => bodyParagraph(line)),
          sectionHeading("F. Tindak Lanjut"),
          ...tindakLanjut.map((line) => bodyParagraph(line)),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 260, after: 120 },
            children: [
              new TextRun({
                text: `${editable.tempat}, ${formatDateLongID(editable.tanggalLaporan)}`,
                size: 22,
                font: FONT,
              }),
            ],
          }),
          signatureTable,
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

export function kinerjaDocxFilename(data: KinerjaReportData) {
  return `Laporan-Kinerja-Bulanan-${data.monthName}-${data.year}.docx`;
}
