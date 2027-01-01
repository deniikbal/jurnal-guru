import { SignJWT, jwtVerify } from "jose";
import { isUuid } from "./ids";

export const SESSION_COOKIE = "jurnal_session";

export type SessionPayload = {
  userId: string;
  name: string;
  email: string;
  role: "admin" | "guru";
};

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET belum diatur. Isi di .env.local");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

export async function verifySession(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      algorithms: ["HS256"],
    });
    const userId = String(payload.userId ?? "");
    // Sesi lama (sebelum migrasi UUID) memakai id angka — paksa login ulang.
    if (!isUuid(userId)) return null;
    return {
      userId,
      name: String(payload.name),
      email: String(payload.email),
      role: payload.role === "admin" ? "admin" : "guru",
    };
  } catch {
    return null;
  }
}
