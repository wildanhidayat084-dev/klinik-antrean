import { NextResponse } from "next/server";
import {
  checkStaffPassword,
  createStaffToken,
  STAFF_COOKIE,
  STAFF_SESSION_SECONDS,
} from "@/lib/staff-session";

// Pembatas percobaan login: maksimal 5 kali salah per alamat per 15 menit.
// Disimpan di memori server (cukup untuk tugas ini; di hosting dengan banyak
// server, pembatasnya sebaiknya dipindah ke penyimpanan bersama).
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "lokal";
}

export async function POST(request: Request) {
  try {
    const now = Date.now();

    // Buang catatan yang sudah kedaluwarsa
    for (const [key, entry] of attempts) {
      if (entry.resetAt <= now) attempts.delete(key);
    }

    const key = clientKey(request);
    const entry = attempts.get(key);

    if (entry && entry.count >= MAX_ATTEMPTS) {
      return NextResponse.json(
        { message: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." },
        { status: 429 }
      );
    }

    let body: { password?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ message: "Permintaan tidak valid." }, { status: 400 });
    }

    if (typeof body.password !== "string" || body.password.length === 0) {
      return NextResponse.json({ message: "Kata sandi wajib diisi." }, { status: 400 });
    }

    if (!checkStaffPassword(body.password)) {
      attempts.set(key, {
        count: (entry?.count ?? 0) + 1,
        resetAt: entry?.resetAt ?? now + WINDOW_MS,
      });

      return NextResponse.json({ message: "Kata sandi salah." }, { status: 401 });
    }

    attempts.delete(key);

    const response = NextResponse.json({ message: "Login berhasil." });
    response.cookies.set({
      name: STAFF_COOKIE,
      value: createStaffToken(),
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: STAFF_SESSION_SECONDS,
    });

    return response;
  } catch (error) {
    console.error("Login petugas gagal:", error instanceof Error ? error.message : error);

    return NextResponse.json(
      { message: "Login petugas belum dapat diproses. Hubungi pengelola sistem." },
      { status: 500 }
    );
  }
}