"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatLongDate, formatTime } from "@/lib/format";
import { todayInJakarta } from "@/lib/date";
import { AppInfoModal } from "@/app/_components/app-info-modal";

type Step = 1 | 2 | 3;

type SunatSlot = {
  id: string;
  service_id: string;
  visit_date: string;
  session_name: string;
  start_time: string;
  end_time: string;
  capacity: number;
  remaining: number;
  is_full: boolean;
};

type SunatBookingResult = {
  booking_number: string;
  status: string;
  child_name: string;
  child_birth_date: string;
  guardian_name: string;
  guardian_whatsapp: string;
  notes: string | null;
  service_name: string;
  visit_date: string;
  session_name: string;
  start_time: string;
  end_time: string;
};

export default function SunatBookingPage() {
  const [step, setStep] = useState<Step>(1);

  // Jadwal
  const [slots, setSlots] = useState<SunatSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotError, setSlotError] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("");

  // Form data anak & wali
  const [formData, setFormData] = useState({
    child_name: "",
    child_birth_date: "",
    guardian_name: "",
    guardian_whatsapp: "",
    notes: "",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Submitting
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [bookingResult, setBookingResult] = useState<SunatBookingResult | null>(null);
  const [maxDate, setMaxDate] = useState("");

  // Load jadwal sunat
  useEffect(() => {
    let cancelled = false;

    async function loadSunatSlots() {
      try {
        const response = await fetch("/api/sunat/slots");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Gagal memuat jadwal sunat.");
        }

        if (!cancelled) {
          setSlots(data.slots ?? []);
          if (data.today) setMaxDate(data.today);
        }
      } catch (error) {
        if (!cancelled) {
          setSlotError(
            error instanceof Error ? error.message : "Terjadi kesalahan saat memuat jadwal."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingSlots(false);
        }
      }
    }

    loadSunatSlots();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedSlot = slots.find((s) => s.id === selectedSlotId);

  function handleInputChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: "" }));
  }

  function validateStep2(): boolean {
    const errors: Record<string, string> = {};

    if (formData.child_name.trim().length < 2) {
      errors.child_name = "Nama anak minimal 2 karakter.";
    }

    if (!formData.child_birth_date) {
      errors.child_birth_date = "Tanggal lahir anak wajib diisi.";
    } else if (formData.child_birth_date > todayInJakarta()) {
      errors.child_birth_date = "Tanggal lahir tidak boleh di masa depan.";
    }

    if (formData.guardian_name.trim().length < 2) {
      errors.guardian_name = "Nama orang tua/wali minimal 2 karakter.";
    }

    const cleanWa = formData.guardian_whatsapp.replace(/\D/g, "");
    if (!formData.guardian_whatsapp.trim()) {
      errors.guardian_whatsapp = "Nomor WhatsApp wajib diisi.";
    } else if (cleanWa.length < 9) {
      errors.guardian_whatsapp = "Nomor WhatsApp minimal 9 digit.";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleConfirmBooking() {
    if (!selectedSlotId || !validateStep2() || submitting) return;

    setSubmitting(true);
    setSubmitError("");

    try {
      const response = await fetch("/api/sunat/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slot_id: selectedSlotId,
          child_name: formData.child_name,
          child_birth_date: formData.child_birth_date,
          guardian_name: formData.guardian_name,
          guardian_whatsapp: formData.guardian_whatsapp,
          notes: formData.notes.trim() || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setSubmitError(data.message || "Gagal membuat booking.");
        return;
      }

      setBookingResult(data.booking);
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setSelectedSlotId("");
    setFormData({
      child_name: "",
      child_birth_date: "",
      guardian_name: "",
      guardian_whatsapp: "",
      notes: "",
    });
    setFormErrors({});
    setBookingResult(null);
    setStep(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white print:min-h-0">
      {/* Header Navigasi */}
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
            <div className="leading-tight">
              <p className="text-lg font-bold text-slate-900">Klinik Sehat</p>
              <p className="text-xs text-slate-500">Layanan Khusus Sunat Modern</p>
            </div>
          </Link>
          <nav aria-label="Menu" className="flex flex-wrap items-center gap-1 sm:gap-2 text-sm font-semibold">
            <Link href="/" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Antrean Umum
            </Link>
            <Link href="/sunat/status" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Cek Status Booking
            </Link>
            <Link href="/riwayat" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Riwayat
            </Link>
            <AppInfoModal />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 print:p-0">
        {/* Step Indicator */}
        <div className="mb-8 print:hidden">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span className={step >= 1 ? "text-teal-700" : "text-slate-400"}>1. Pilih Jadwal</span>
            <span className={step >= 2 ? "text-teal-700" : "text-slate-400"}>2. Data Anak & Wali</span>
            <span className={step === 3 ? "text-teal-700" : "text-slate-400"}>3. Bukti Booking</span>
          </div>
          <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-teal-700 transition-all duration-300"
              style={{ width: step === 1 ? "33%" : step === 2 ? "66%" : "100%" }}
            />
          </div>
        </div>

        {/* STEP 1: PILIH JADWAL (AC 1.3.1) */}
        {step === 1 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="text-2xl font-bold text-slate-900">Pilih Jadwal Tindakan Sunat</h1>
            <p className="mt-1 text-sm text-slate-500">
              Jadwal tindakan sunat dibuka khusus pada hari Selasa & Kamis sesi pagi. Pilih tanggal yang tersedia di bawah.
            </p>

            {loadingSlots && (
              <div className="py-12 text-center text-slate-500">
                <p>Memuat jadwal ketersediaan sunat...</p>
              </div>
            )}

            {slotError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
                <p>{slotError}</p>
              </div>
            )}

            {!loadingSlots && !slotError && slots.length === 0 && (
              <div className="mt-6 rounded-xl bg-slate-50 p-8 text-center text-slate-600">
                <p className="font-semibold">Belum ada jadwal sunat yang dibuka untuk saat ini.</p>
                <p className="mt-1 text-sm text-slate-500">Silakan hubungi petugas klinik untuk informasi jadwal selanjutnya.</p>
              </div>
            )}

            {!loadingSlots && slots.length > 0 && (
              <div className="mt-6 space-y-3">
                {slots.map((slot) => {
                  const isSelected = selectedSlotId === slot.id;

                  return (
                    <div
                      key={slot.id}
                      onClick={() => {
                        if (!slot.is_full) {
                          setSelectedSlotId(slot.id);
                        }
                      }}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border p-4 transition-all ${
                        slot.is_full
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 opacity-60"
                          : isSelected
                          ? "cursor-pointer border-teal-600 bg-teal-50/50 shadow-sm ring-2 ring-teal-600"
                          : "cursor-pointer border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50"
                      }`}
                    >
                      <div>
                        <p className="font-bold text-slate-900">{formatLongDate(slot.visit_date)}</p>
                        <p className="text-sm text-slate-600">
                          Sesi {slot.session_name} · {formatTime(slot.start_time)} – {formatTime(slot.end_time)} WIB
                        </p>
                      </div>

                      <div className="mt-3 sm:mt-0 flex items-center gap-3">
                        {slot.is_full ? (
                          <span className="rounded-lg bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
                            Penuh
                          </span>
                        ) : (
                          <span className="rounded-lg bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                            Sisa {slot.remaining} kuota
                          </span>
                        )}
                        <input
                          type="radio"
                          name="slot_choice"
                          checked={isSelected}
                          disabled={slot.is_full}
                          onChange={() => setSelectedSlotId(slot.id)}
                          className="h-5 w-5 text-teal-700 focus:ring-teal-600 cursor-pointer disabled:cursor-not-allowed"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-8 flex justify-end border-t border-slate-100 pt-5">
              <button
                type="button"
                disabled={!selectedSlotId}
                onClick={() => setStep(2)}
                className="rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Lanjut isi data diri →
              </button>
            </div>
          </section>
        )}

        {/* STEP 2: FORMULIR DATA ANAK & WALI (AC 1.3.2) */}
        {step === 2 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="text-2xl font-bold text-slate-900">Data Pasien & Orang Tua / Wali</h1>
            <p className="mt-1 text-sm text-slate-500">
              Lengkapi data anak yang akan disunat dan kontak orang tua/wali untuk konfirmasi.
            </p>

            {selectedSlot && (
              <div className="mt-4 rounded-xl bg-teal-50 border border-teal-200 p-4 text-sm text-teal-900">
                <span className="font-bold">Jadwal yang dipilih: </span>
                {formatLongDate(selectedSlot.visit_date)} (Sesi {selectedSlot.session_name} · {formatTime(selectedSlot.start_time)}–{formatTime(selectedSlot.end_time)} WIB)
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (validateStep2()) {
                  handleConfirmBooking();
                }
              }}
              className="mt-6 space-y-4"
            >
              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Nama Lengkap Anak <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  name="child_name"
                  value={formData.child_name}
                  onChange={handleInputChange}
                  placeholder="Contoh: Muhammad Rizky"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
                />
                {formErrors.child_name && (
                  <p className="mt-1 text-xs text-red-600">{formErrors.child_name}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Tanggal Lahir Anak <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  name="child_birth_date"
                  value={formData.child_birth_date}
                  max={maxDate || undefined}
                  onChange={handleInputChange}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
                />
                {formErrors.child_birth_date && (
                  <p className="mt-1 text-xs text-red-600">{formErrors.child_birth_date}</p>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4">
                <label className="block text-sm font-semibold text-slate-800">
                  Nama Lengkap Orang Tua / Wali <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  name="guardian_name"
                  value={formData.guardian_name}
                  onChange={handleInputChange}
                  placeholder="Contoh: Ahmad Hidayat"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
                />
                {formErrors.guardian_name && (
                  <p className="mt-1 text-xs text-red-600">{formErrors.guardian_name}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Nomor WhatsApp Orang Tua / Wali <span className="text-red-600">*</span>
                </label>
                <input
                  type="tel"
                  name="guardian_whatsapp"
                  value={formData.guardian_whatsapp}
                  onChange={handleInputChange}
                  placeholder="Contoh: 081234567890"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Nomor ini digunakan untuk verifikasi status booking dan konfirmasi oleh klinik.
                </p>
                {formErrors.guardian_whatsapp && (
                  <p className="mt-1 text-xs text-red-600">{formErrors.guardian_whatsapp}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  name="notes"
                  rows={3}
                  value={formData.notes}
                  onChange={handleInputChange}
                  placeholder="Contoh: Ada riwayat alergi obat tertentu atau kondisi khusus."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
                />
              </div>

              {submitError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {submitError}
                </div>
              )}

              <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 hover:bg-slate-50"
                >
                  ← Kembali ke Jadwal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting ? "Memproses..." : "Konfirmasi Booking Sunat"}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* STEP 3: BUKTI PENDAFTARAN BOOKING SUNAT (AC 1.3.2) */}
        {step === 3 && bookingResult && (
          <section>
            <div className="mb-6 print:hidden">
              <h1 className="text-2xl font-bold text-slate-900">Booking Berhasil Diajukan</h1>
              <p className="mt-1 text-sm text-slate-600">
                Simpan nomor booking di bawah ini. Anda dapat memantau status konfirmasi melalui halaman cek status.
              </p>
            </div>

            {/* Kartu Bukti Cetak */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:border-none print:shadow-none">
              <div className="bg-teal-700 px-6 py-4 text-white">
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-100">
                  Bukti Reservasi Layanan Sunat
                </p>
                <p className="text-lg font-bold">Klinik Sehat</p>
              </div>

              <div className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Nomor Booking</p>
                    <p className="mt-1 text-3xl font-black text-teal-800">{bookingResult.booking_number}</p>
                  </div>
                  <div className="mt-3 sm:mt-0">
                    <span className="inline-block rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">
                      Status: Menunggu Konfirmasi Petugas
                    </span>
                  </div>
                </div>

                <dl className="mt-5 space-y-3 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Nama Pasien (Anak)</dt>
                    <dd className="font-bold text-slate-900">{bookingResult.child_name}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Tanggal Lahir Anak</dt>
                    <dd className="font-semibold text-slate-900">{bookingResult.child_birth_date}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Orang Tua / Wali</dt>
                    <dd className="font-semibold text-slate-900">{bookingResult.guardian_name}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">No. WhatsApp Wali</dt>
                    <dd className="font-semibold text-slate-900">{bookingResult.guardian_whatsapp}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Jadwal Tindakan</dt>
                    <dd className="font-bold text-slate-900">{formatLongDate(bookingResult.visit_date)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Sesi Waktu</dt>
                    <dd className="font-semibold text-slate-900">
                      {bookingResult.session_name} ({formatTime(bookingResult.start_time)} – {formatTime(bookingResult.end_time)} WIB)
                    </dd>
                  </div>
                  {bookingResult.notes && (
                    <div className="flex justify-between border-t border-slate-100 pt-2">
                      <dt className="text-slate-500">Catatan Khusus</dt>
                      <dd className="italic text-slate-700">{bookingResult.notes}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>

            {/* Aksi */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800"
              >
                Cetak Bukti Booking ↓
              </button>
              <Link
                href="/sunat/status"
                className="rounded-xl border border-teal-700 bg-white px-6 py-3 text-center font-semibold text-teal-800 hover:bg-teal-50"
              >
                Pantau Status Booking →
              </Link>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50 sm:ml-auto"
              >
                Booking Jadwal Lain
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
