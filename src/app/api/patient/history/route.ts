import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { patientAccessSchema } from "@/lib/validations/patient-access";
import { patientAccess } from "@/lib/rate-limit";
import { mapQueueStatus, QUEUE_STATUS_LABEL } from "@/lib/queue-status";

const NO_STORE = { "Cache-Control": "no-store" };

type HistoryRow = {
  registration_number: string;
  queue_number: number;
  status: string;
  visit_date: string;
  service_name: string;
  session_name: string;
  start_time: string;
  end_time: string;
};

// Data pasien dan riwayat kunjungannya. Dibuka dengan nomor WhatsApp + tanggal lahir.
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

    const parsed = patientAccessSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Periksa kembali data yang dimasukkan.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const { whatsapp, birth_date } = parsed.data;

    if (patientAccess.isBlocked(request, whatsapp)) {
      return NextResponse.json(
        { message: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." },
        { status: 429, headers: NO_STORE }
      );
    }

    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc("get_patient_history", {
      p_whatsapp: whatsapp,
      p_birth_date: birth_date,
    });

    if (error) {
      console.error("Gagal mengambil riwayat pasien:", error.message);

      return NextResponse.json(
        { message: "Riwayat belum dapat dimuat. Silakan coba lagi." },
        { status: 500, headers: NO_STORE }
      );
    }

    // Pesan yang sama untuk "nomor salah" dan "tanggal lahir salah"
    if (!data) {
      patientAccess.recordFailure(request, whatsapp);

      return NextResponse.json(
        { message: "Data pasien tidak ditemukan. Periksa nomor WhatsApp dan tanggal lahir." },
        { status: 404, headers: NO_STORE }
      );
    }

    patientAccess.recordSuccess(whatsapp);

    const history = ((data.history ?? []) as HistoryRow[]).map((row) => {
      const code = mapQueueStatus(row.status);

      return {
        registration_number: row.registration_number,
        queue_number: row.queue_number,
        visit_date: row.visit_date,
        service_name: row.service_name,
        session_name: row.session_name,
        start_time: row.start_time,
        end_time: row.end_time,
        status_code: code,
        status_label: QUEUE_STATUS_LABEL[code],
      };
    });

    return NextResponse.json({ patient: data.patient, history }, { headers: NO_STORE });
  } catch (error) {
    console.error("Kesalahan API riwayat pasien:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan saat memuat riwayat." },
      { status: 500, headers: NO_STORE }
    );
  }
}