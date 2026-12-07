import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sunatStatusSchema } from "@/lib/validations/sunat";
import { sunatStatusAccess } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ message: "Permintaan tidak valid." }, { status: 400, headers: NO_STORE });
    }

    const parsed = sunatStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Periksa kembali data yang dimasukkan.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const { booking_number, guardian_whatsapp } = parsed.data;

    if (sunatStatusAccess.isBlocked(request, booking_number)) {
      return NextResponse.json(
        { message: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." },
        { status: 429, headers: NO_STORE }
      );
    }

    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc("get_sunat_booking_status", {
      p_booking_number: booking_number,
      p_guardian_whatsapp: guardian_whatsapp,
    });

    if (error) {
      console.error("Gagal mengambil status booking sunat:", error.message);
      return NextResponse.json(
        { message: "Status booking belum dapat dimuat. Silakan coba lagi." },
        { status: 500, headers: NO_STORE }
      );
    }

    if (!data) {
      sunatStatusAccess.recordFailure(request, booking_number);

      return NextResponse.json(
        { message: "Data booking tidak ditemukan. Periksa nomor booking dan nomor WhatsApp wali." },
        { status: 404, headers: NO_STORE }
      );
    }

    sunatStatusAccess.recordSuccess(booking_number);

    return NextResponse.json({ booking: data }, { headers: NO_STORE });
  } catch (error) {
    console.error("Kesalahan API status booking sunat:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat memuat status booking." },
      { status: 500, headers: NO_STORE }
    );
  }
}
