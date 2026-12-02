import { NextResponse } from "next/server";
import { isStaffRequest } from "@/lib/staff-session";

// Dipakai halaman petugas untuk memastikan sesinya masih berlaku
export async function GET(request: Request) {
  try {
    if (!isStaffRequest(request)) {
      return NextResponse.json(
        { message: "Silakan login sebagai petugas." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Pengecekan sesi petugas gagal:", error instanceof Error ? error.message : error);

    return NextResponse.json(
      { message: "Sesi petugas belum dapat diperiksa." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}