import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStaffRequest } from "@/lib/staff-session";

const NO_STORE = { "Cache-Control": "no-store" };
const UNAUTHORIZED = { message: "Sesi petugas berakhir. Silakan login kembali." };

export async function GET(request: Request) {
  try {
    if (!isStaffRequest(request)) {
      return NextResponse.json(UNAUTHORIZED, { status: 401, headers: NO_STORE });
    }

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const dateParam = searchParams.get("date");

    const supabase = createAdminClient();

    let query = supabase
      .from("sunat_bookings")
      .select(`
        id,
        booking_number,
        child_name,
        child_birth_date,
        guardian_name,
        guardian_whatsapp,
        notes,
        status,
        created_at,
        appointment_slots (
          id,
          visit_date,
          session_name,
          start_time,
          end_time
        )
      `)
      .order("created_at", { ascending: false });

    if (statusParam && statusParam !== "all") {
      query = query.eq("status", statusParam);
    }

    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      query = query.eq("appointment_slots.visit_date", dateParam);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Gagal mengambil daftar booking sunat:", error.message);
      return NextResponse.json({ message: "Daftar booking belum dapat dimuat." }, { status: 500, headers: NO_STORE });
    }

    // Format relasi slot jika berupa array
    const items = (data ?? []).map((row) => {
      const slot = Array.isArray(row.appointment_slots) ? row.appointment_slots[0] : row.appointment_slots;
      return {
        id: row.id,
        booking_number: row.booking_number,
        child_name: row.child_name,
        child_birth_date: row.child_birth_date,
        guardian_name: row.guardian_name,
        guardian_whatsapp: row.guardian_whatsapp,
        notes: row.notes,
        status: row.status,
        created_at: row.created_at,
        slot: slot || null,
      };
    });

    return NextResponse.json({ items }, { headers: NO_STORE });
  } catch (error) {
    console.error("Kesalahan API daftar booking sunat:", error);
    return NextResponse.json({ message: "Terjadi kesalahan saat memuat daftar booking." }, { status: 500, headers: NO_STORE });
  }
}
