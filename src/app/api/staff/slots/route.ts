import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStaffRequest } from "@/lib/staff-session";
import { todayInJakarta } from "@/lib/date";
import { createSlotSchema, updateSlotSchema } from "@/lib/validations/slot";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNAUTHORIZED = {
  message: "Sesi petugas berakhir. Silakan login kembali.",
};

// GET: Ambil sesi untuk pendaftaran walk-in ATAU kelola seluruh jadwal
export async function GET(request: Request) {
  try {
    if (!isStaffRequest(request)) {
      return NextResponse.json(UNAUTHORIZED, { status: 401, headers: NO_STORE });
    }

    const { searchParams } = new URL(request.url);
    const isManage = searchParams.get("manage") === "true";
    const serviceId = searchParams.get("service_id");
    const supabase = createAdminClient();

    // Mode Kelola Jadwal (Petugas melihat semua jadwal ke depan)
    if (isManage) {
      let query = supabase
        .from("appointment_slots")
        .select(`
          id,
          service_id,
          visit_date,
          session_name,
          start_time,
          end_time,
          capacity,
          is_active,
          created_at,
          services (
            id,
            name
          )
        `)
        .gte("visit_date", todayInJakarta())
        .order("visit_date", { ascending: true })
        .order("start_time", { ascending: true });

      if (serviceId && UUID_RE.test(serviceId)) {
        query = query.eq("service_id", serviceId);
      }

      const { data, error } = await query;

      if (error) {
        console.error("Gagal mengambil daftar jadwal petugas:", error.message);
        return NextResponse.json(
          { message: "Daftar jadwal belum dapat dimuat." },
          { status: 500, headers: NO_STORE }
        );
      }

      // Ambil ketersediaan sisa kuota dari view slot_availability
      const { data: availList } = await supabase
        .from("slot_availability")
        .select("id, remaining");

      const remainingMap = new Map<string, number>(
        (availList ?? []).map((a) => [a.id, a.remaining])
      );

      const items = (data ?? []).map((slot) => {
        const service = Array.isArray(slot.services)
          ? slot.services[0]
          : slot.services;
        const remaining = remainingMap.get(slot.id) ?? slot.capacity;

        return {
          id: slot.id,
          service_id: slot.service_id,
          service_name: service?.name || "Layanan",
          visit_date: slot.visit_date,
          session_name: slot.session_name,
          start_time: slot.start_time,
          end_time: slot.end_time,
          capacity: slot.capacity,
          remaining,
          is_active: slot.is_active,
        };
      });

      return NextResponse.json({ date: todayInJakarta(), items }, { headers: NO_STORE });
    }

    // Mode Walk-in (Sesi hari ini untuk satu layanan tertentu)
    if (!serviceId || !UUID_RE.test(serviceId)) {
      return NextResponse.json(
        { message: "Pilih layanan yang valid." },
        { status: 400, headers: NO_STORE }
      );
    }

    const date = todayInJakarta();

    const { data, error } = await supabase
      .from("slot_availability")
      .select("id, session_name, start_time, end_time, capacity, remaining")
      .eq("service_id", serviceId)
      .eq("visit_date", date)
      .order("start_time", { ascending: true });

    if (error) {
      console.error("Gagal mengambil sesi hari ini:", error.message);
      return NextResponse.json(
        { message: "Sesi belum dapat dimuat." },
        { status: 500, headers: NO_STORE }
      );
    }

    const slots = (data ?? []).map((slot) => ({
      ...slot,
      is_full: slot.remaining <= 0,
    }));

    return NextResponse.json({ date, slots }, { headers: NO_STORE });
  } catch (error) {
    console.error("Kesalahan API sesi petugas:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat mengambil sesi." },
      { status: 500, headers: NO_STORE }
    );
  }
}

// POST: Petugas membuat sesi jadwal baru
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

    const parsed = createSlotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Periksa kembali data jadwal yang diisi.",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();

    // Pastikan layanan valid & aktif
    const { data: service, error: serviceError } = await supabase
      .from("services")
      .select("id, name")
      .eq("id", input.service_id)
      .eq("is_active", true)
      .maybeSingle();

    if (serviceError || !service) {
      return NextResponse.json(
        { message: "Layanan tidak ditemukan atau sedang tidak aktif." },
        { status: 400, headers: NO_STORE }
      );
    }

    // Insert ke tabel appointment_slots
    const { data: newSlot, error: insertError } = await supabase
      .from("appointment_slots")
      .insert({
        service_id: input.service_id,
        visit_date: input.visit_date,
        session_name: input.session_name,
        start_time: input.start_time,
        end_time: input.end_time,
        capacity: input.capacity,
        is_active: true,
      })
      .select("id, visit_date, session_name, start_time, end_time, capacity, is_active")
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          { message: `Sesi "${input.session_name}" untuk layanan ini pada tanggal tersebut sudah pernah dibuat.` },
          { status: 409, headers: NO_STORE }
        );
      }

      console.error("Gagal menambahkan sesi jadwal:", insertError.message);
      return NextResponse.json(
        { message: "Gagal menyimpan jadwal baru. Silakan coba lagi." },
        { status: 500, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      {
        message: `Jadwal ${service.name} (${input.session_name}) pada ${input.visit_date} berhasil ditambahkan.`,
        slot: newSlot,
      },
      { status: 201, headers: NO_STORE }
    );
  } catch (error) {
    console.error("Kesalahan API tambah jadwal petugas:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat menambahkan jadwal." },
      { status: 500, headers: NO_STORE }
    );
  }
}

// PATCH: Petugas mengubah status aktif / kapasitas sesi
export async function PATCH(request: Request) {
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

    const parsed = updateSlotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: "Data pembaruan tidak valid." },
        { status: 400, headers: NO_STORE }
      );
    }

    const { slot_id, ...updates } = parsed.data;
    const supabase = createAdminClient();

    const { data: updated, error } = await supabase
      .from("appointment_slots")
      .update(updates)
      .eq("id", slot_id)
      .select("id, is_active, capacity")
      .single();

    if (error) {
      console.error("Gagal memperbarui sesi jadwal:", error.message);
      return NextResponse.json(
        { message: "Gagal memperbarui jadwal." },
        { status: 500, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      { message: "Jadwal berhasil diperbarui.", slot: updated },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("Kesalahan API update jadwal petugas:", error);
    return NextResponse.json(
      { message: "Terjadi kesalahan saat memperbarui jadwal." },
      { status: 500, headers: NO_STORE }
    );
  }
}
