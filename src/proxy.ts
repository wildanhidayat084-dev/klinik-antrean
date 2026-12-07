import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { STAFF_COOKIE, verifyStaffToken } from "@/lib/staff-session";

/**
 * Penjaga rute area petugas: memastikan semua halaman /petugas/*
 * (kecuali /petugas/login) hanya bisa diakses dengan cookie sesi petugas yang valid.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(STAFF_COOKIE)?.value;

  let isAuthenticated = false;
  try {
    isAuthenticated = verifyStaffToken(token);
  } catch {
    isAuthenticated = false;
  }

  if (pathname === "/petugas/login") {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL("/petugas/antrean", request.url));
    }
    return NextResponse.next();
  }

  if (!isAuthenticated) {
    return NextResponse.redirect(new URL("/petugas/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/petugas", "/petugas/:path*"],
};
