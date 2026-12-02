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
// per nomor (5 kali salah) dan per alamat (20 kali salah), masing-masing 15 menit.
const WINDOW_MS = 15 * 60 * 1000;
const byWhatsapp = createAttemptLimiter(5, WINDOW_MS);
const byIp = createAttemptLimiter(20, WINDOW_MS);

export const patientAccess = {
  isBlocked(request: Request, whatsapp: string): boolean {
    return byWhatsapp.isBlocked(whatsapp) || byIp.isBlocked(clientIp(request));
  },
  recordFailure(request: Request, whatsapp: string): void {
    byWhatsapp.recordFailure(whatsapp);
    byIp.recordFailure(clientIp(request));
  },
  recordSuccess(whatsapp: string): void {
    byWhatsapp.reset(whatsapp);
  },
};