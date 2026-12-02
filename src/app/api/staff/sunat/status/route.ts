import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStaffRequest } from "@/lib/staff-session";
import { sunatStaffActionSchema } from "@/lib/validations/sunat";

const NO_STORE = { "Cache-Control": "no-store" };
const UNAUTHORIZED = { message: "Sesi petugas berakhir. Silakan login kembali." };

export async function POST(request: Request) {
  try {
    if (!isStaffRequest(request)) {
      return NextResponse.json(UNAUTHORIZED, { status: 401, headers: NO_STORE });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ message: "Permintaan tidak valid." }, { status: 400, headers: NO_STORE });
    }

    const parsed = sunatStaffActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ message: "Data aksi tidak valid." }, { status: 400, headers: NO_STORE });
    }

    const { booking_id, action } = parsed.data;
    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc("staff_update_sunat_booking", {
      p_booking_id: booking_id,
      p_action: action,
    });

    if (error) {
      console.error("Gagal memperbarui status booking sunat:", error.message);
      return NextResponse.json(
        { message: "Status booking belum dapat diperbarui." },
        { status: 500, headers: NO_STORE }
      );
    }

    const result = data as { ok: boolean; code?: string; status?: string; booking_number?: string } | null;

    if (!result?.ok) {
      if (result?.code === "INVALID_TRANSITION") {
        return NextResponse.json(
          { message: `Perubahan status tidak diperbolehkan dari status ${result.status}.` },
          { status: 409, headers: NO_STORE }
        );
      }
      return NextResponse.json(
        { message: "Aksi tidak dapat diproses." },
        { status: 400, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      {
        message: `Status booking ${result.booking_number} berhasil diperbarui menjadi ${result.status}.`,
        booking: result,
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("Kesalahan API update status booking sunat:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat memperbarui status booking." },
      { status: 500, headers: NO_STORE }
    );
  }
}
