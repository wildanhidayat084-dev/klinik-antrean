import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sunatBookingSchema } from "@/lib/validations/sunat";
import { bookingSubmitAccess } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    if (bookingSubmitAccess.isBlocked(request)) {
      return NextResponse.json(
        { message: "Terlalu banyak permintaan booking. Coba lagi beberapa menit lagi." },
        { status: 429 }
      );
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ message: "Permintaan tidak valid." }, { status: 400 });
    }

    const parsed = sunatBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Periksa kembali data formulir booking.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    bookingSubmitAccess.recordAttempt(request);
    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc("create_sunat_booking", {
      p_slot_id: input.slot_id,
      p_child_name: input.child_name,
      p_child_birth_date: input.child_birth_date,
      p_guardian_name: input.guardian_name,
      p_guardian_whatsapp: input.guardian_whatsapp,
      p_notes: input.notes || null,
    });

    if (error) {
      if (error.message.includes("SLOT_FULL")) {
        return NextResponse.json(
          { message: "Sesi jadwal ini sudah penuh. Silakan pilih sesi lain." },
          { status: 409 }
        );
      }
      if (error.message.includes("SLOT_NOT_FOUND") || error.message.includes("SLOT_EXPIRED")) {
        return NextResponse.json(
          { message: "Sesi jadwal tidak tersedia atau telah kedaluwarsa." },
          { status: 400 }
        );
      }
      if (error.code === "23505" || error.message.includes("sunat_bookings_child_slot_active_uq")) {
        return NextResponse.json(
          { message: "Anak dengan nama dan tanggal lahir ini sudah memiliki booking aktif pada sesi tersebut." },
          { status: 409 }
        );
      }

      console.error("Booking sunat gagal:", error.message);
      return NextResponse.json(
        { message: "Booking gagal diproses. Silakan coba lagi." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { message: "Booking berhasil dibuat.", booking: data },
      { status: 201 }
    );
  } catch (error) {
    console.error("Kesalahan pada API booking sunat:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat memproses booking sunat." },
      { status: 500 }
    );
  }
}
