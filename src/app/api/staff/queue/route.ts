import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStaffRequest } from "@/lib/staff-session";
import { todayInJakarta } from "@/lib/date";
import { mapQueueStatus, QUEUE_STATUS_LABEL } from "@/lib/queue-status";

const NO_STORE = { "Cache-Control": "no-store" };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UNAUTHORIZED = {
  message: "Sesi petugas berakhir. Silakan login kembali.",
};

// Relasi dari Supabase bisa berupa satu objek atau larik berisi satu objek
function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

type Row = {
  id: string;
  registration_number: string;
  queue_number: number;
  status: string;
  visit_date: string;
  service_id: string;
  patients: { full_name: string } | { full_name: string }[] | null;
  services: { name: string } | { name: string }[] | null;
  appointment_slots:
    | { session_name: string; start_time: string; end_time: string }
    | { session_name: string; start_time: string; end_time: string }[]
    | null;
};

// ---------- Daftar antrean ----------

export async function GET(request: Request) {
  try {
    if (!isStaffRequest(request)) {
      return NextResponse.json(UNAUTHORIZED, { status: 401, headers: NO_STORE });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const serviceId = searchParams.get("service_id");

    if (dateParam && !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return NextResponse.json(
        { message: "Format tanggal tidak valid." },
        { status: 400, headers: NO_STORE }
      );
    }

    if (serviceId && !UUID_RE.test(serviceId)) {
      return NextResponse.json(
        { message: "Layanan tidak valid." },
        { status: 400, headers: NO_STORE }
      );
    }

    const date = dateParam || todayInJakarta();
    const supabase = createAdminClient();

    let query = supabase
      .from("appointments")
      .select(
        "id, registration_number, queue_number, status, visit_date, service_id, patients(full_name), services(name), appointment_slots(session_name, start_time, end_time)"
      )
      .eq("visit_date", date)
      .order("queue_number", { ascending: true });

    if (serviceId) {
      query = query.eq("service_id", serviceId);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Gagal mengambil daftar antrean:", error.message);

      return NextResponse.json(
        { message: "Daftar antrean belum dapat dimuat." },
        { status: 500, headers: NO_STORE }
      );
    }

    const items = ((data ?? []) as unknown as Row[]).map((row) => {
      const code = mapQueueStatus(row.status);
      const slot = one(row.appointment_slots);

      return {
        id: row.id,
        registration_number: row.registration_number,
        queue_number: row.queue_number,
        status_code: code,
        status_label: QUEUE_STATUS_LABEL[code],
        service_id: row.service_id,
        service_name: one(row.services)?.name ?? "-",
        patient_name: one(row.patients)?.full_name ?? "-",
        session_name: slot?.session_name ?? "-",
        start_time: slot?.start_time ?? "",
        end_time: slot?.end_time ?? "",
      };
    });

    return NextResponse.json({ date, items }, { headers: NO_STORE });
  } catch (error) {
    console.error("Kesalahan API daftar antrean:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan saat memuat daftar antrean." },
      { status: 500, headers: NO_STORE }
    );
  }
}

// ---------- Panggil / selesaikan ----------

const actionSchema = z.object({
  appointment_id: z.string().regex(UUID_RE, "Pendaftaran tidak valid."),
  action: z.enum(["call", "finish"], { error: "Aksi tidak dikenal." }),
});

export async function POST(request: Request) {
  try {
    if (!isStaffRequest(request)) {
      return NextResponse.json(UNAUTHORIZED, { status: 401, headers: NO_STORE });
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

    const parsed = actionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Permintaan tidak valid." },
        { status: 400, headers: NO_STORE }
      );
    }

    const supabase = createAdminClient();

    const { data, error } = await supabase.rpc("staff_update_queue", {
      p_appointment_id: parsed.data.appointment_id,
      p_action: parsed.data.action,
    });

    if (error) {
      console.error("Gagal memperbarui antrean:", error.message);

      return NextResponse.json(
        { message: "Antrean belum dapat diperbarui. Silakan coba lagi." },
        { status: 500, headers: NO_STORE }
      );
    }

    const result = data as {
      ok: boolean;
      code?: string;
      status?: string;
      queue_number?: number;
    } | null;

    if (result?.ok) {
      const number = result.queue_number;
      const message =
        parsed.data.action === "call"
          ? `Nomor ${number} dipanggil.`
          : `Pelayanan nomor ${number} selesai.`;

      return NextResponse.json(
        {
          message,
          queue_number: number,
          status_code: mapQueueStatus(result.status ?? ""),
        },
        { headers: NO_STORE }
      );
    }

    switch (result?.code) {
      case "NOT_FOUND":
        return NextResponse.json(
          { message: "Pendaftaran tidak ditemukan." },
          { status: 404, headers: NO_STORE }
        );
      case "NOT_WAITING":
        return NextResponse.json(
          {
            message:
              "Pasien ini tidak sedang menunggu (mungkin sudah dipanggil, selesai, atau dibatalkan). Daftar akan diperbarui.",
          },
          { status: 409, headers: NO_STORE }
        );
      case "BUSY":
        return NextResponse.json(
          {
            message: `Nomor ${result.queue_number} masih sedang dipanggil. Selesaikan dulu sebelum memanggil nomor berikutnya.`,
          },
          { status: 409, headers: NO_STORE }
        );
      case "NOT_CALLED":
        return NextResponse.json(
          { message: "Pasien ini belum dipanggil. Daftar akan diperbarui." },
          { status: 409, headers: NO_STORE }
        );
      default:
        console.error("Jawaban tak terduga dari staff_update_queue:", result);

        return NextResponse.json(
          { message: "Antrean belum dapat diperbarui. Silakan coba lagi." },
          { status: 500, headers: NO_STORE }
        );
    }
  } catch (error) {
    console.error("Kesalahan API memperbarui antrean:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan saat memperbarui antrean." },
      { status: 500, headers: NO_STORE }
    );
  }
}