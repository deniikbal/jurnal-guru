import { ApiError, runApi } from "@/lib/mobile-api/core";
import { handleMetaRoutes } from "@/lib/mobile-api/meta";
import { handleMasterRoutes } from "@/lib/mobile-api/master";
import { handleAcademicRoutes } from "@/lib/mobile-api/academic";
import { handleReportRoutes } from "@/lib/mobile-api/reports";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path?: string[] }> };

async function dispatch(method: string, request: Request, context: Ctx) {
  return runApi(async () => {
    const params = await context.params;
    const segments = (params.path ?? []).filter(Boolean);
    const url = new URL(request.url);
    const handlers = [
      () => handleMetaRoutes(method, segments, request),
      () => handleMasterRoutes(method, segments, request, url),
      () => handleAcademicRoutes(method, segments, request, url),
      () => handleReportRoutes(method, segments, request, url),
    ];
    for (const handler of handlers) {
      const response = await handler();
      if (response) return response;
    }
    throw new ApiError(404, "Endpoint tidak ditemukan.");
  });
}

export async function GET(request: Request, context: Ctx) {
  return dispatch("GET", request, context);
}
export async function POST(request: Request, context: Ctx) {
  return dispatch("POST", request, context);
}
export async function PUT(request: Request, context: Ctx) {
  return dispatch("PUT", request, context);
}
export async function DELETE(request: Request, context: Ctx) {
  return dispatch("DELETE", request, context);
}
