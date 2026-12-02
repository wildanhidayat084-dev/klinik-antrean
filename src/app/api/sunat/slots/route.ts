import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { todayInJakarta } from "@/lib/date";

export async function GET() {
  try {
    const supabase = createAdminClient();

    // 1. Ambil layanan Sunat
    const { data: service, error: serviceError } = await supabase
      .from("services")
      .select("id, name, description")
      .eq("name", "Sunat")
      .eq("is_active", true)
      .maybeSingle();

    if (serviceError) {
      console.error("Gagal mengambil data layanan sunat:", serviceError.message);
      return NextResponse.json({ message: "Layanan sunat belum dapat dimuat." }, { status: 500 });
    }

    if (!service) {
      return NextResponse.json({ message: "Layanan sunat tidak aktif." }, { status: 404 });
    }

    // 2. Ambil ketersediaan slot khusus Sunat dari view slot_availability
    const { data: slots, error: slotsError } = await supabase
      .from("slot_availability")
      .select("id, service_id, visit_date, session_name, start_time, end_time, capacity, remaining")
      .eq("service_id", service.id)
      .gte("visit_date", todayInJakarta())
      .order("visit_date", { ascending: true })
      .order("start_time", { ascending: true });

    if (slotsError) {
      console.error("Gagal mengambil jadwal sunat:", slotsError.message);
      return NextResponse.json({ message: "Jadwal sunat belum dapat dimuat." }, { status: 500 });
    }

    const formattedSlots = (slots ?? []).map((slot) => ({
      ...slot,
      is_full: slot.remaining <= 0,
    }));

    return NextResponse.json({
      today: todayInJakarta(),
      service,
      slots: formattedSlots,
    });
  } catch (error) {
    console.error("Kesalahan API jadwal sunat:", error);
    return NextResponse.json({ message: "Terjadi kesalahan saat memuat jadwal sunat." }, { status: 500 });
  }
}
