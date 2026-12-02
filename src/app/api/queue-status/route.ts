import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { queueStatusSchema } from "@/lib/validations/queue-status";
import { mapQueueStatus, QUEUE_STATUS_LABEL } from "@/lib/queue-status";

// Status antrean selalu berubah, jangan pernah disimpan di cache
const NO_STORE = { "Cache-Control": "no-store" };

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

    const parsed = queueStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Periksa kembali data yang dimasukkan.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc("get_queue_status", {
      p_registration_number: parsed.data.registration_number,
      p_whatsapp: parsed.data.whatsapp,
    });

    if (error) {
      console.error("Gagal mengambil status antrean:", error.message);

      return NextResponse.json(
        { message: "Status antrean belum dapat dimuat. Silakan coba lagi." },
        { status: 500, headers: NO_STORE }
      );
    }

    // Pesan yang sama untuk "nomor salah" dan "WhatsApp salah",
    // supaya orang tidak bisa menebak mana yang benar.
    if (!data) {
      return NextResponse.json(
        {
          message:
            "Pendaftaran tidak ditemukan. Periksa nomor pendaftaran dan nomor WhatsApp Anda.",
        },
        { status: 404, headers: NO_STORE }
      );
    }

    const code = mapQueueStatus(data.status);

    return NextResponse.json(
      {
        queue: {
          ...data,
          status_code: code,
          status_label: QUEUE_STATUS_LABEL[code],
        },
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("Kesalahan API status antrean:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan saat memuat status antrean." },
      { status: 500, headers: NO_STORE }
    );
  }
}