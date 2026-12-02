import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStaffRequest } from "@/lib/staff-session";
import { normalizeWhatsApp } from "@/lib/validations/patient";

const NO_STORE = { "Cache-Control": "no-store" };

// Petugas mencari pasien berdasarkan nomor WhatsApp
export async function GET(request: Request) {
  try {
    if (!isStaffRequest(request)) {
      return NextResponse.json(
        { message: "Sesi petugas berakhir. Silakan login kembali." },
        { status: 401, headers: NO_STORE }
      );
    }

    const raw = new URL(request.url).searchParams.get("whatsapp") ?? "";
    const whatsapp = normalizeWhatsApp(raw);

    if (!/^\+[1-9]\d{7,14}$/.test(whatsapp)) {
      return NextResponse.json(
        { message: "Gunakan nomor WhatsApp yang valid." },
        { status: 400, headers: NO_STORE }
      );
    }

    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from("patients")
      .select("full_name, gender, birth_date, whatsapp")
      .eq("whatsapp", whatsapp)
      .maybeSingle();

    if (error) {
      console.error("Gagal mencari pasien:", error.message);

      return NextResponse.json(
        { message: "Pencarian pasien belum dapat diproses. Silakan coba lagi." },
        { status: 500, headers: NO_STORE }
      );
    }

    // patient = null berarti pasien baru
    return NextResponse.json({ whatsapp, patient: data ?? null }, { headers: NO_STORE });
  } catch (error) {
    console.error("Kesalahan API pencarian pasien:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan saat mencari pasien." },
      { status: 500, headers: NO_STORE }
    );
  }
}