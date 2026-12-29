import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import {
  buildKinerjaDocx,
  getKinerjaReportData,
  getKinerjaSettings,
  kinerjaDocxFilename,
} from "@/lib/kinerja-report";
import { normalizeMonth } from "@/lib/monthly-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalizeDate(value: string | null) {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const url = new URL(request.url);
  const month = normalizeMonth(url.searchParams.get("month"));
  const mapelParam = url.searchParams.get("mapelId");
  const mapelId = isUuid(mapelParam ?? "") ? mapelParam : null;
  const tingkat = url.searchParams.get("tingkat");

  const data = await getKinerjaReportData({
    userId: session.userId,
    userName: session.name,
    month,
    mapelId,
    tingkat,
  });

  const settings = await getKinerjaSettings(session.userId);
  const tempat =
    (url.searchParams.get("tempat") ?? "").trim() ||
    settings?.tempat?.trim() ||
    data.tempat;

  const buffer = await buildKinerjaDocx(data, {
    kendala: (url.searchParams.get("kendala") ?? "").slice(0, 4000),
    tindakLanjut: (url.searchParams.get("tindakLanjut") ?? "").slice(0, 4000),
    tempat,
    tanggalLaporan: normalizeDate(url.searchParams.get("tanggal")),
  });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${kinerjaDocxFilename(data)}"`,
      "Cache-Control": "no-store",
    },
  });
}
