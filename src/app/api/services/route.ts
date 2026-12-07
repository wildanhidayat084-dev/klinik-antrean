import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStaffRequest } from "@/lib/staff-session";

// Mengambil daftar layanan klinik yang aktif.
// Secara default, layanan yang hanya dipesan lewat formulir booking (Sunat)
// disembunyikan agar tidak tercampur di pendaftaran antrean biasa.
// Kirim ?all=true untuk menampilkan seluruh layanan (khusus petugas).
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const all = searchParams.get("all") === "true";

    if (all && !isStaffRequest(request)) {
      return NextResponse.json(
        { message: "Akses ditolak." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const supabase = createAdminClient();

    let query = supabase
      .from("services")
      .select("id, name, description, booking_only")
      .eq("is_active", true)
      .order("name");

    if (!all) {
      query = query.eq("booking_only", false);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Gagal mengambil layanan:", error.message);

      return NextResponse.json(
        { message: "Layanan belum dapat dimuat." },
        { status: 500 }
      );
    }

    return NextResponse.json({ services: data });
  } catch (error) {
    console.error("Kesalahan konfigurasi layanan:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan pada server." },
      { status: 500 }
    );
  }
}
