import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { listActivities } from "@/lib/queries";

export const dynamic = "force-dynamic";

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return new Response("Forbidden", { status: 403 });
  }

  const sp = request.nextUrl.searchParams;
  const from = sp.get("from") || undefined;
  const to = sp.get("to") || undefined;
  const subject = sp.get("subject")?.trim() || undefined;
  const parsedTeacherId = sp.get("teacherId")
    ? Number(sp.get("teacherId"))
    : undefined;
  const teacherId = Number.isFinite(parsedTeacherId)
    ? parsedTeacherId
    : undefined;

  const rows = await listActivities({
    from,
    to,
    teacherId,
    subject,
    limit: 5000,
  });

  const header = [
    "Tanggal",
    "Jam",
    "Guru",
    "Mata Pelajaran",
    "Kelas",
    "Catatan",
  ];
  const lines = [
    header.join(","),
    ...rows.map((row) =>
      [
        row.date,
        row.time.slice(0, 5),
        row.teacherName,
        row.subject,
        row.className,
        row.notes ?? "",
      ]
        .map(csvEscape)
        .join(","),
    ),
  ];

  const csv = `\uFEFF${lines.join("\r\n")}`;
  const filename = `laporan-kegiatan-${from ?? "awal"}-${to ?? "akhir"}.csv`;

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
