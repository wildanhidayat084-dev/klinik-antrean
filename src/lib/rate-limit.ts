// Pembatas percobaan yang disimpan di memori server.
// Cukup untuk tugas ini. Di hosting dengan banyak server (serverless), hitungannya
// terpisah per server, jadi pembatas sebaiknya dipindah ke penyimpanan bersama.

export type AttemptLimiter = {
  isBlocked: (key: string, now?: number) => boolean;
  recordFailure: (key: string, now?: number) => void;
  reset: (key: string) => void;
};

export function createAttemptLimiter(maxFailures: number, windowMs: number): AttemptLimiter {
  const entries = new Map<string, { count: number; resetAt: number }>();

  function prune(now: number) {
    for (const [key, entry] of entries) {
      if (entry.resetAt <= now) entries.delete(key);
    }
  }

  return {
    isBlocked(key, now = Date.now()) {
      prune(now);
      const entry = entries.get(key);
      return entry !== undefined && entry.count >= maxFailures;
    },
    recordFailure(key, now = Date.now()) {
      prune(now);
      const entry = entries.get(key);
      entries.set(key, {
        count: (entry?.count ?? 0) + 1,
        resetAt: entry?.resetAt ?? now + windowMs,
      });
    },
    reset(key) {
      entries.delete(key);
    },
  };
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "lokal";
}

// Akses data pasien (nomor WhatsApp + tanggal lahir): tebakan tanggal lahir dibatasi
// per kunci (5 kali salah) dan per alamat (20 kali salah), masing-masing 15 menit.
const WINDOW_MS = 15 * 60 * 1000;

function createKeyedAccessLimiter(maxPerKey = 5, maxPerIp = 20) {
  const byKey = createAttemptLimiter(maxPerKey, WINDOW_MS);
  const byIp = createAttemptLimiter(maxPerIp, WINDOW_MS);

  return {
    isBlocked(request: Request, key: string): boolean {
      return byKey.isBlocked(key) || byIp.isBlocked(clientIp(request));
    },
    recordFailure(request: Request, key: string): void {
      byKey.recordFailure(key);
      byIp.recordFailure(clientIp(request));
    },
    recordSuccess(key: string): void {
      byKey.reset(key);
    },
  };
}

export const patientAccess = createKeyedAccessLimiter(5, 20);
export const queueStatusAccess = createKeyedAccessLimiter(5, 20);
export const sunatStatusAccess = createKeyedAccessLimiter(5, 20);

// Pembatas pengiriman pendaftaran/booking publik per IP (maksimal 10 kali per 15 menit)
const bookingByIp = createAttemptLimiter(10, WINDOW_MS);

export const bookingSubmitAccess = {
  isBlocked(request: Request): boolean {
    return bookingByIp.isBlocked(clientIp(request));
  },
  recordAttempt(request: Request): void {
    bookingByIp.recordFailure(clientIp(request));
  },
};