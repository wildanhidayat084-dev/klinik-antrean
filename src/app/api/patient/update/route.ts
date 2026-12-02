import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { patientUpdateSchema } from "@/lib/validations/patient-access";
import { patientAccess } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };

// Memperbarui nama dan jenis kelamin pasien. Syaratnya sama dengan membuka riwayat:
// nomor WhatsApp dan tanggal lahir harus cocok dengan data tersimpan.
export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Permintaan tidak valid." },
        { status: 400, headers: NO_STORE }
      );
    }

    const parsed = patientUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Periksa kembali data yang dimasukkan.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const { whatsapp, birth_date, full_name, gender } = parsed.data;

    if (patientAccess.isBlocked(request, whatsapp)) {
      return NextResponse.json(
        { message: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." },
        { status: 429, headers: NO_STORE }
      );
    }

    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc("update_patient_profile", {
      p_whatsapp: whatsapp,
      p_birth_date: birth_date,
      p_full_name: full_name,
      p_gender: gender,
    });

    if (error) {
      console.error("Gagal memperbarui data pasien:", error.message);

      return NextResponse.json(
        { message: "Data belum dapat diperbarui. Silakan coba lagi." },
        { status: 500, headers: NO_STORE }
      );
    }

    if (!data) {
      patientAccess.recordFailure(request, whatsapp);

      return NextResponse.json(
        { message: "Data pasien tidak ditemukan. Periksa nomor WhatsApp dan tanggal lahir." },
        { status: 404, headers: NO_STORE }
      );
    }

    patientAccess.recordSuccess(whatsapp);

    return NextResponse.json(
      { message: "Data berhasil diperbarui.", patient: data.patient },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("Kesalahan API pembaruan pasien:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan saat memperbarui data." },
      { status: 500, headers: NO_STORE }
    );
  }
}