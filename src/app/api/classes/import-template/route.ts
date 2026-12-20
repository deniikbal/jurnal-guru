import * as XLSX from "xlsx";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return new Response("Forbidden", { status: 403 });
  }

  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Nama Kelas"],
    ["X 1"],
    ["X 2"],
    ["XI IPA 1"],
  ]);
  sheet["!cols"] = [{ wch: 30 }];
  XLSX.utils.book_append_sheet(workbook, sheet, "Kelas");
  const buffer = XLSX.write(workbook, {
    type: "buffer",
    bookType: "xlsx",
  }) as Buffer;

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="template-import-kelas.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
