import type { SQL } from "drizzle-orm";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_MATERI_CHARS = 2000;

/** Kuota pemakaian AI per guru per hari (direset saat server restart). */
export const AI_DAILY_LIMIT = 30;

const buckets = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const hits = (buckets.get(userId) ?? []).filter((t) => now - t < DAY_MS);
  if (hits.length >= AI_DAILY_LIMIT) return true;
  hits.push(now);
  buckets.set(userId, hits);
  return false;
}

export type MateriInput = {
  userId: string;
  mapel: string;
  kelas: string;
  topik: string;
  catatan?: string;
};

export type MateriResult =
  | { ok: true; materi: string }
  | { ok: false; error: string; status: 503 | 429 };

function buildPrompt(input: MateriInput): string {
  const lines = [
    "Kamu membantu guru di Indonesia menulis deskripsi materi atau kegiatan pembelajaran untuk jurnal mengajar.",
    "",
    "Tulis deskripsi untuk:",
    `- Mata pelajaran: ${input.mapel || "-"}`,
    `- Kelas: ${input.kelas || "-"}`,
    `- Topik atau inti kegiatan: ${input.topik}`,
  ];
  if (input.catatan && input.catatan.trim().length > 0) {
    lines.push(`- Catatan tambahan dari guru: ${input.catatan.trim()}`);
  }
  lines.push(
    "",
    "Aturan:",
    "- Bahasa Indonesia, singkat dan padat.",
    "- Tulis HANYA garis pokok kegiatan: 3 sampai 5 poin, satu baris per poin,",
    "  diawali tanda hubung (-) di baris sendiri.",
    "- Tiap poin maksimal sekitar 12 kata, berisi langkah atau pokok materi saja.",
    "- Jangan ada paragraf, kalimat pembuka, penutup, markdown, emoji, atau daftar bernomor.",
    "- Jangan menyapa. Balas hanya poin-poinnya.",
  );
  return lines.join("\n");
}

export async function draftMateri(
  input: MateriInput,
): Promise<MateriResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.startsWith("***")) {
    return {
      ok: false,
      error: "Fitur AI belum aktif: kunci Gemini belum diatur di server.",
      status: 503,
    };
  }
  if (rateLimited(input.userId)) {
    return {
      ok: false,
      error: `Kuota AI harian tercapai (maksimal ${AI_DAILY_LIMIT} kali per hari). Coba lagi besok.`,
      status: 429,
    };
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildPrompt(input) }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    return {
      ok: false,
      error: "Layanan AI tidak dapat dihubungi. Periksa koneksi server lalu coba lagi.",
      status: 503,
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: "Layanan AI sedang bermasalah. Coba beberapa saat lagi.",
      status: 503,
    };
  }

  let materi = "";
  try {
    const body = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const parts = body.candidates?.[0]?.content?.parts ?? [];
    materi = parts.map((p) => p.text ?? "").join("").trim();
  } catch {
    materi = "";
  }
  if (materi.length < 20) {
    return {
      ok: false,
      error: "AI tidak menghasilkan materi. Coba topik yang lebih spesifik.",
      status: 503,
    };
  }
  if (materi.length > MAX_MATERI_CHARS) {
    materi = materi.slice(0, MAX_MATERI_CHARS);
  }
  return { ok: true, materi };
}
