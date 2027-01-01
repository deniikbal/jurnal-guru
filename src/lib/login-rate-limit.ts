/**
 * Pembatas percobaan login gagal (brute-force guard).
 * Disimpan di memori proses (sama seperti kuota AI di lib/ai.ts),
 * jadi hitungan direset saat server restart.
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

const failures = new Map<string, number[]>();

function prune(key: string, now: number) {
  const hits = (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length === 0) {
    failures.delete(key);
  } else {
    failures.set(key, hits);
  }
  return hits;
}

/** Apakah kunci (email atau IP) sudah terkunci karena terlalu banyak gagal login. */
export function isLoginLocked(key: string): boolean {
  const now = Date.now();
  return prune(key, now).length >= MAX_FAILURES;
}

/** Catat satu percobaan login gagal. */
export function recordLoginFailure(key: string) {
  const now = Date.now();
  const hits = prune(key, now);
  hits.push(now);
  failures.set(key, hits);
}

/** Bersihkan hitungan setelah login berhasil. */
export function clearLoginFailures(key: string) {
  failures.delete(key);
}

export const LOGIN_LOCK_MESSAGE =
  "Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.";
