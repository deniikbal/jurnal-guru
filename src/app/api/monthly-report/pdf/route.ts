import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import {
  buildMonthlyReportPdf,
  getMonthlyReportData,
  monthlyReportPdfFilename,
  normalizeMonth,
} from "@/lib/monthly-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(request.url);
  const month = normalizeMonth(url.searchParams.get("month"));
  const requestedTeacher = url.searchParams.get("teacherId");
  // Guru hanya boleh mengunduh laporannya sendiri; admin boleh memilih guru.
  const teacherId =
    session.role === "admin" && isUuid(requestedTeacher ?? "")
      ? (requestedTeacher as string)
      : session.userId;

  const data = await getMonthlyReportData(teacherId, month);
  if (!data) {
    return new Response("Guru tidak ditemukan", { status: 404 });
  }

  const pdf = buildMonthlyReportPdf(data);
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${monthlyReportPdfFilename(data)}"`,
      "Cache-Control": "no-store",
    },
  });
}
