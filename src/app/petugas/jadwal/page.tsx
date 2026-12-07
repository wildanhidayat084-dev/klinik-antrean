"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatLongDate, formatTime } from "@/lib/format";
import { todayInJakarta } from "@/lib/date";

type Service = {
  id: string;
  name: string;
};

type SlotItem = {
  id: string;
  service_id: string;
  service_name: string;
  visit_date: string;
  session_name: string;
  start_time: string;
  end_time: string;
  capacity: number;
  remaining: number;
  is_active: boolean;
};

export default function PetugasJadwalPage() {
  const router = useRouter();

  // Data
  const [services, setServices] = useState<Service[]>([]);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filterService, setFilterService] = useState("all");
  const [reloadKey, setReloadKey] = useState(0);
  const [minDate, setMinDate] = useState("");

  // Form Tambah Jadwal
  const [form, setForm] = useState({
    service_id: "",
    visit_date: "",
    session_name: "Pagi",
    start_time: "08:00",
    end_time: "12:00",
    capacity: 10,
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formNotice, setFormNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [togglingId, setTogglingId] = useState("");

  // Load services & slots
  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      try {
        const [resServices, resSlots] = await Promise.all([
          fetch("/api/services?all=true", { cache: "no-store" }),
          fetch("/api/staff/slots?manage=true", { cache: "no-store" }),
        ]);

        if (resSlots.status === 401 || resServices.status === 401) {
          router.replace("/petugas/login");
          return;
        }

        const dataServices = await resServices.json();
        const dataSlots = await resSlots.json();

        if (cancelled) return;

        if (resServices.ok) {
          const list = dataServices.services ?? [];
          setServices(list);
          setForm((prev) => {
            if (!prev.service_id && list.length > 0) {
              return { ...prev, service_id: list[0].id };
            }
            return prev;
          });
        }

        if (resSlots.ok) {
          setSlots(dataSlots.items ?? []);
          if (dataSlots.date) {
            setMinDate(dataSlots.date);
            setForm((prev) => ({
              ...prev,
              visit_date: prev.visit_date || dataSlots.date,
            }));
          }
          setLoadError("");
        } else {
          setLoadError(dataSlots.message || "Gagal memuat jadwal.");
        }
      } catch {
        if (!cancelled) {
          setLoadError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [reloadKey, router]);

  function handleInputChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "capacity" ? Number(value) : value,
    }));
    setFormErrors((prev) => ({ ...prev, [name]: "" }));
    setFormError("");
  }

  function validateForm(): boolean {
    const errors: Record<string, string> = {};

    if (!form.service_id) errors.service_id = "Pilih layanan.";
    if (!form.visit_date) errors.visit_date = "Pilih tanggal kunjungan.";
    else if (form.visit_date < todayInJakarta()) {
      errors.visit_date = "Tanggal tidak boleh di masa lalu.";
    }

    if (!form.session_name.trim()) errors.session_name = "Nama sesi wajib diisi.";
    if (!form.start_time) errors.start_time = "Jam mulai wajib diisi.";
    if (!form.end_time) errors.end_time = "Jam selesai wajib diisi.";
    else if (form.end_time <= form.start_time) {
      errors.end_time = "Jam selesai harus lebih akhir dari jam mulai.";
    }

    if (!form.capacity || form.capacity < 1) {
      errors.capacity = "Kapasitas minimal 1 pasien.";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormNotice("");
    setFormError("");

    if (!validateForm() || submitting) return;

    setSubmitting(true);

    try {
      const response = await fetch("/api/staff/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (response.status === 401) {
        router.replace("/petugas/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setFormError(data.message || "Gagal menambahkan jadwal.");
        return;
      }

      setFormNotice(data.message);
      // Reset jam atau sesi
      setReloadKey((prev) => prev + 1);
    } catch {
      setFormError("Tidak dapat terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(slotId: string, currentStatus: boolean) {
    setTogglingId(slotId);
    try {
      const response = await fetch("/api/staff/slots", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot_id: slotId, is_active: !currentStatus }),
      });

      if (response.status === 401) {
        router.replace("/petugas/login");
        return;
      }

      if (response.ok) {
        setReloadKey((prev) => prev + 1);
      }
    } catch {
      // ignore
    } finally {
      setTogglingId("");
    }
  }

  const filteredSlots = slots.filter((slot) => {
    if (filterService === "all") return true;
    return slot.service_id === filterService;
  });

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white print:min-h-0">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
            <div className="leading-tight">
              <p className="text-lg font-bold text-slate-900">Klinik Sehat</p>
              <p className="text-xs text-slate-500">Kelola Jadwal & Sesi Pelayanan</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Segarkan ↻
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-slate-900">Jadwal & Kuota Pelayanan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Tambahkan tanggal, sesi waktu, dan kapasitas pasien yang dapat didaftarkan di sistem.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {/* Form Tambah Jadwal */}
          <section className="md:col-span-1 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
            <h2 className="text-lg font-bold text-slate-900">Tambah Sesi Baru</h2>
            <p className="text-xs text-slate-500 mt-0.5">Buka kuota jadwal untuk tanggal tertentu.</p>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-sm">
              <div>
                <label className="block font-semibold text-slate-800">Layanan / Poli</label>
                <select
                  name="service_id"
                  value={form.service_id}
                  onChange={handleInputChange}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {formErrors.service_id && (
                  <p className="mt-1 text-xs text-red-600">{formErrors.service_id}</p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-800">Tanggal Kunjungan</label>
                <input
                  type="date"
                  name="visit_date"
                  min={minDate || undefined}
                  value={form.visit_date}
                  onChange={handleInputChange}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-slate-900 focus:border-teal-700 focus:outline-none"
                />
                {formErrors.visit_date && (
                  <p className="mt-1 text-xs text-red-600">{formErrors.visit_date}</p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-800">Nama Sesi</label>
                <input
                  type="text"
                  name="session_name"
                  placeholder="Contoh: Pagi, Siang, Sore"
                  value={form.session_name}
                  onChange={handleInputChange}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-slate-900 focus:border-teal-700 focus:outline-none"
                />
                {formErrors.session_name && (
                  <p className="mt-1 text-xs text-red-600">{formErrors.session_name}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-800">Jam Mulai</label>
                  <input
                    type="time"
                    name="start_time"
                    value={form.start_time}
                    onChange={handleInputChange}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  {formErrors.start_time && (
                    <p className="mt-1 text-xs text-red-600">{formErrors.start_time}</p>
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-slate-800">Jam Selesai</label>
                  <input
                    type="time"
                    name="end_time"
                    value={form.end_time}
                    onChange={handleInputChange}
                    className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  {formErrors.end_time && (
                    <p className="mt-1 text-xs text-red-600">{formErrors.end_time}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-800">Kapasitas Pasien (Kuota)</label>
                <input
                  type="number"
                  name="capacity"
                  min={1}
                  max={200}
                  value={form.capacity}
                  onChange={handleInputChange}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-slate-900 focus:border-teal-700 focus:outline-none"
                />
                {formErrors.capacity && (
                  <p className="mt-1 text-xs text-red-600">{formErrors.capacity}</p>
                )}
              </div>

              {formNotice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  {formNotice}
                </div>
              )}

              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-teal-700 py-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {submitting ? "Menyimpan..." : "Simpan Sesi Jadwal"}
              </button>
            </form>
          </section>

          {/* Daftar Jadwal */}
          <section className="md:col-span-2">
            <div className="flex items-center justify-between pb-4">
              <h2 className="text-lg font-bold text-slate-900">Daftar Jadwal Mendatang</h2>
              <div className="flex items-center gap-2 text-sm">
                <label htmlFor="filterPoli" className="font-semibold text-slate-600">Poli:</label>
                <select
                  id="filterPoli"
                  value={filterService}
                  onChange={(e) => setFilterService(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800"
                >
                  <option value="all">Semua Layanan</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading && (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
                Memuat data jadwal...
              </div>
            )}

            {loadError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {loadError}
              </div>
            )}

            {!loading && filteredSlots.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
                <p className="font-semibold">Belum ada sesi jadwal yang terdaftar.</p>
                <p className="text-xs text-slate-400 mt-1">Tambahkan sesi baru menggunakan formulir di sebelah kiri.</p>
              </div>
            )}

            {!loading && filteredSlots.length > 0 && (
              <div className="space-y-3">
                {filteredSlots.map((slot) => {
                  const isToggling = togglingId === slot.id;
                  const isSunat = slot.service_name.toLowerCase().includes("sunat");

                  return (
                    <div
                      key={slot.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border bg-white p-4 shadow-sm transition-all ${
                        !slot.is_active ? "opacity-60 bg-slate-50" : ""
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                              isSunat
                                ? "bg-purple-100 text-purple-800"
                                : "bg-teal-100 text-teal-800"
                            }`}
                          >
                            {slot.service_name}
                          </span>
                          <span className="font-bold text-slate-900">
                            {formatLongDate(slot.visit_date)}
                          </span>
                          {!slot.is_active && (
                            <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">
                              Nonaktif
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-slate-600 mt-1">
                          Sesi <span className="font-semibold">{slot.session_name}</span> · {formatTime(slot.start_time)}–{formatTime(slot.end_time)} WIB
                        </p>
                      </div>

                      <div className="mt-3 sm:mt-0 flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-xs text-slate-400">Sisa / Kapasitas</p>
                          <p className="text-sm font-bold text-slate-800">
                            {slot.remaining} / {slot.capacity}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleActive(slot.id, slot.is_active)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            slot.is_active
                              ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              : "border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100"
                          }`}
                        >
                          {isToggling
                            ? "..."
                            : slot.is_active
                            ? "Nonaktifkan"
                            : "Aktifkan"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
