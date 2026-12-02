import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Sesi petugas: cookie bertanda tangan (HMAC), tanpa library tambahan.
// Isi cookie hanya "role" dan waktu kedaluwarsa. Kata sandi tidak pernah disimpan di cookie.

export const STAFF_COOKIE = "klinik_staff";
export const STAFF_SESSION_SECONDS = 8 * 60 * 60; // 8 jam

function sessionSecret(): string {
  const secret = process.env.STAFF_SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("STAFF_SESSION_SECRET belum diatur (minimal 16 karakter).");
  }
  return secret;
}

function sign(data: string): string {
  return createHmac("sha256", sessionSecret()).update(data).digest("base64url");
}

export function createStaffToken(nowMs: number = Date.now()): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: "staff",
      exp: Math.floor(nowMs / 1000) + STAFF_SESSION_SECONDS,
    })
  ).toString("base64url");

  return `${payload}.${sign(payload)}`;
}

export function verifyStaffToken(
  token: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;

  const [payload, signature] = parts;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(payload));

  // Bandingkan dengan cara yang tidak membocorkan petunjuk lewat waktu proses
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return false;
  }

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return (
      data.role === "staff" &&
      typeof data.exp === "number" &&
      data.exp > Math.floor(nowMs / 1000)
    );
  } catch {
    return false;
  }
}

// Apakah permintaan ini datang dari petugas yang sudah login?
export function isStaffRequest(request: Request): boolean {
  const header = request.headers.get("cookie") ?? "";

  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === STAFF_COOKIE) {
      return verifyStaffToken(rest.join("="));
    }
  }

  return false;
}

// Cocokkan kata sandi dengan STAFF_PASSWORD di .env.local
export function checkStaffPassword(input: string): boolean {
  const expected = process.env.STAFF_PASSWORD;
  if (!expected) {
    throw new Error("STAFF_PASSWORD belum diatur.");
  }

  // Di-hash dulu supaya panjangnya sama, lalu dibandingkan dengan aman
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}