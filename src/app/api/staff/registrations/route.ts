import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStaffRequest } from "@/lib/staff-session";
import { appointmentSchema } from "@/lib/validations/appointment";

const NO_STORE = { "Cache-Control": "no-store" };

// Petugas mendaftarkan pasien yang datang langsung
export async function POST(request: Request) {
  try {
    if (!isStaffRequest(request)) {
      return NextResponse.json(
        { message: "Sesi petugas berakhir. Silakan login kembali." },
        { status: 401, headers: NO_STORE }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Permintaan tidak valid." },
        { status: 400, headers: NO_STORE }
      );
    }

    const parsed = appointmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Periksa kembali data pendaftaran.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc("staff_register_walkin", {
      p_full_name: input.full_name,
      p_gender: input.gender,
      p_birth_date: input.birth_date,
      p_whatsapp: input.whatsapp,
      p_service_id: input.service_id,
      p_slot_id: input.slot_id,
    });

    if (error) {
      if (error.message.includes("SLOT_FULL")) {
        return NextResponse.json(
          { message: "Sesi ini sudah penuh. Pilih sesi lain." },
          { status: 409, headers: NO_STORE }
        );
      }

      if (
        error.message.includes("SLOT_NOT_FOUND") ||
        error.message.includes("SLOT_EXPIRED")
      ) {
        return NextResponse.json(
          { message: "Sesi tidak tersedia. Pilih sesi lain." },
          { status: 400, headers: NO_STORE }
        );
      }

      if (error.code === "23505") {
        return NextResponse.json(
          { message: "Pasien ini sudah terdaftar pada sesi tersebut." },
          { status: 409, headers: NO_STORE }
        );
      }

      console.error("Pendaftaran oleh petugas gagal:", error.message);

      return NextResponse.json(
        { message: "Pendaftaran gagal diproses. Silakan coba lagi." },
        { status: 500, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      { message: "Pasien berhasil didaftarkan.", appointment: data },
      { status: 201, headers: NO_STORE }
    );
  } catch (error) {
    console.error("Kesalahan API pendaftaran petugas:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan saat memproses pendaftaran." },
      { status: 500, headers: NO_STORE }
    );
  }
}