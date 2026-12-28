import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import {
  SESSION_COOKIE,
  verifySession,
  type SessionPayload,
} from "@/lib/session-token";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, "Format data tidak valid.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "Format data tidak valid.");
  }
  return body as Record<string, unknown>;
}

export async function requireApiSession(
  request: Request,
  adminOnly = false,
): Promise<SessionPayload> {
  const header = request.headers.get("authorization") ?? "";
  let token = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
  if (!token) {
    // Fallback: sesi web lewat cookie (dipakai untuk menyajikan gambar).
    const cookies = request.headers.get("cookie") ?? "";
    const match = cookies.match(
      new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`),
    );
    if (match) token = decodeURIComponent(match[1]);
  }
  if (!token) {
    throw new ApiError(401, "Sesi login tidak valid atau sudah berakhir.");
  }
  const payload = await verifySession(token);
  if (!payload) {
    throw new ApiError(401, "Sesi login tidak valid atau sudah berakhir.");
  }
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
    })
    .from(users)
    .where(eq(users.id, payload.userId))
    .limit(1);
  if (!user || !user.isActive) {
    throw new ApiError(401, "Akun tidak aktif atau sesi sudah berakhir.");
  }
  const session: SessionPayload = {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
  if (adminOnly && session.role !== "admin") {
    throw new ApiError(403, "Akses hanya untuk admin.");
  }
  return session;
}

export async function runApi(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof ApiError) {
      return json({ error: error.message }, error.status);
    }
    console.error("[mobile-api]", error);
    return json({ error: "Terjadi kesalahan pada server." }, 500);
  }
}

export function pagingFrom(url: URL, defaultSize = 10) {
  const pageRaw = Number.parseInt(url.searchParams.get("page") ?? "", 10);
  const sizeRaw = Number.parseInt(url.searchParams.get("pageSize") ?? "", 10);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const pageSize =
    Number.isFinite(sizeRaw) && sizeRaw >= 1
      ? Math.min(sizeRaw, 100)
      : defaultSize;
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export function totalPagesOf(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function pagingMeta(total: number, page: number, pageSize: number) {
  return {
    total,
    page,
    pageSize,
    totalPages: totalPagesOf(total, pageSize),
  };
}

export function isValidDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^\d{2}:\d{2}$/.test(value);
}

export function firstZodError(error: { issues: { message?: string }[] }) {
  return error.issues[0]?.message ?? "Input tidak valid.";
}

export function classSortCompare(a: string, b: string) {
  return a.localeCompare(b, "id", { numeric: true, sensitivity: "base" });
}
