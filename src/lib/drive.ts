import fs from "node:fs";

import { SignJWT, importPKCS8 } from "jose";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";
const FILES_URL = "https://www.googleapis.com/drive/v3/files";

type ServiceAccount = {
  client_email: string;
  private_key: string;
};

let cachedToken: { token: string; expiresAt: number } | null = null;

function readServiceAccount(): ServiceAccount | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  const filePath = process.env.GOOGLE_SERVICE_ACCOUNT_FILE?.trim();
  let text = "";
  if (raw && !raw.startsWith("***") && raw.startsWith("{")) {
    text = raw;
  } else if (filePath) {
    try {
      text = fs.readFileSync(filePath, "utf8");
    } catch {
      return null;
    }
  }
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as ServiceAccount;
    if (!parsed.client_email || !parsed.private_key) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function driveConfigured(): boolean {
  const sa = readServiceAccount();
  return sa !== null && !!process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
}

async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt - 60_000 > now) {
    return cachedToken.token;
  }
  const sa = readServiceAccount();
  if (!sa) throw new Error("Kredensyal service account tidak tersedia.");
  const pkcs8 = sa.private_key.replace(/\\n/g, "\n");
  const key = await importPKCS8(pkcs8, "RS256");
  const assertion = await new SignJWT({ scope: DRIVE_SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email)
    .setAudience(TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error("Gagal mengambil token Google Drive.");
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new Error("Token Google Drive tidak valid.");
  cachedToken = {
    token: body.access_token,
    expiresAt: now + (body.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
}

export async function driveUpload(
  fileName: string,
  mimeType: string,
  bytes: Buffer,
): Promise<string> {
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  if (!folderId) throw new Error("Folder Google Drive belum diatur.");
  const token = await getAccessToken();
  const boundary = `jurnal-guru-${Date.now()}`;
  const metadata = JSON.stringify({
    name: fileName,
    parents: [folderId],
    mimeType,
  });
  const pre = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    "utf8",
  );
  const post = Buffer.from(`\r\n--${boundary}--`, "utf8");
  const body = Buffer.concat([pre, bytes, post]);
  const res = await fetch(
    `${UPLOAD_URL}?uploadType=multipart&supportsAllDrives=true&fields=id`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": `multipart/related; boundary=${boundary}`,
      },
      body: new Uint8Array(body),
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!res.ok) throw new Error("Upload ke Google Drive gagal.");
  const out = (await res.json()) as { id?: string };
  if (!out.id) throw new Error("Google Drive tidak mengembalikan ID file.");
  return out.id;
}

export async function driveDelete(fileId: string): Promise<void> {
  const token = await getAccessToken();
  const res = await fetch(
    `${FILES_URL}/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: "DELETE",
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (!res.ok && res.status !== 404) {
    throw new Error("Gagal menghapus file dari Google Drive.");
  }
}

export async function driveDownload(
  fileId: string,
): Promise<{ bytes: Buffer; mimeType: string }> {
  const token = await getAccessToken();
  const res = await fetch(
    `${FILES_URL}/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!res.ok) throw new Error("Gagal mengambil file dari Google Drive.");
  const bytes = Buffer.from(await res.arrayBuffer());
  return { bytes, mimeType: res.headers.get("content-type") ?? "image/jpeg" };
}
