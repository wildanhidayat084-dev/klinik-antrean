"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatLongDate, formatTime } from "@/lib/format";
import { AppInfoModal } from "@/app/_components/app-info-modal";

type BookingStatus = {
  booking_number: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  child_name: string;
  child_birth_date: string;
  guardian_name: string;
  notes: string | null;
  service_name: string;
  visit_date: string;
  session_name: string;
  start_time: string;
  end_time: string;
};

const STATUS_BADGE: Record<string, { badge: string; label: string; hint: string }> = {
  pending: {
    badge: "bg-amber-100 text-amber-800 border-amber-300",
    label: "Menunggu Konfirmasi",
    hint: "Pemesanan Anda sedang ditinjau oleh staf klinik. Silakan periksa berkala.",
  },
  confirmed: {
    badge: "bg-teal-100 text-teal-800 border-teal-300",
    label: "Telah Dikonfirmasi",
    hint: "Jadwal telah disetujui. Silakan hadir di klinik sesuai jadwal yang tertera.",
  },
  completed: {
    badge: "bg-slate-200 text-slate-800 border-slate-300",
    label: "Pelayanan Selesai",
    hint: "Tindakan sunat telah selesai dilaksanakan. Terima kasih.",
  },
  cancelled: {
    badge: "bg-red-100 text-red-800 border-red-300",
    label: "Dibatalkan",
    hint: "Pemesanan jadwal ini telah dibatalkan. Hubungi klinik untuk bantuan.",
  },
};

export default function SunatStatusPage() {
  const [form, setForm] = useState({
    booking_number: "",
    guardian_whatsapp: "",
  });
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [booking, setBooking] = useState<BookingStatus | null>(null);

  async function fetchStatus(bookingNumber: string, whatsapp: string) {
    try {
      const response = await fetch("/api/sunat/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_number: bookingNumber.trim(),
          guardian_whatsapp: whatsapp.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.message || "Data booking tidak ditemukan.");
        return;
      }

      setBooking(data.booking);
      setErrorMessage("");
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.booking_number.trim() || !form.guardian_whatsapp.trim()) {
      setErrorMessage("Nomor booking dan nomor WhatsApp wali wajib diisi.");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    fetchStatus(form.booking_number, form.guardian_whatsapp);
  }

  // Auto refresh tiap 10 detik jika ada booking aktif
  useEffect(() => {
    if (!booking) return;

    const timer = setInterval(() => {
      fetchStatus(form.booking_number, form.guardian_whatsapp);
    }, 10_000);

    return () => clearInterval(timer);
  }, [booking, form.booking_number, form.guardian_whatsapp]);

  const badgeInfo = booking ? STATUS_BADGE[booking.status] || STATUS_BADGE.pending : null;

  return (
    <div className="min-h-screen bg-slate-50 print:bg-white print:min-h-0">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
            <div className="leading-tight">
              <p className="text-lg font-bold text-slate-900">Klinik Sehat</p>
              <p className="text-xs text-slate-500">Cek Status Booking Sunat</p>
            </div>
          </Link>
          <nav aria-label="Menu" className="flex flex-wrap items-center gap-1 sm:gap-2 text-sm font-semibold">
            <Link href="/sunat" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Formulir Booking
            </Link>
            <Link href="/" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Antrean Umum
            </Link>
            <Link href="/status" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Status Antrean
            </Link>
            <AppInfoModal />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-8">
        <h1 className="text-2xl font-bold text-slate-900">Pantau Status Booking Sunat</h1>
        <p className="mt-1 text-sm text-slate-500">
          Masukkan nomor registrasi booking dan nomor WhatsApp wali saat pendaftaran.
        </p>

        {/* Form Pencarian */}
        <form onSubmit={handleSubmit} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800">Nomor Booking</label>
              <input
                type="text"
                value={form.booking_number}
                onChange={(e) => setForm({ ...form, booking_number: e.target.value })}
                placeholder="Contoh: SNT-2026-1001"
                className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700 uppercase"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800">Nomor WhatsApp Wali</label>
              <input
                type="tel"
                value={form.guardian_whatsapp}
                onChange={(e) => setForm({ ...form, guardian_whatsapp: e.target.value })}
                placeholder="Contoh: 081234567890"
                className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
              />
            </div>

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-teal-700 py-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {loading ? "Memeriksa status..." : "Cari Status Booking"}
            </button>
          </div>
        </form>

        {/* Tampilan Hasil Status Booking */}
        {booking && badgeInfo && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="bg-teal-700 px-6 py-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wide text-teal-100">Status Terkini</p>
                <p className="text-lg font-bold">{booking.booking_number}</p>
              </div>
              <span className={`rounded-xl border px-3 py-1 text-xs font-bold ${badgeInfo.badge}`}>
                {badgeInfo.label}
              </span>
            </div>

            <div className="p-6">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-sm text-slate-700">
                {badgeInfo.hint}
              </div>

              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Nama Pasien (Anak)</dt>
                  <dd className="font-bold text-slate-900">{booking.child_name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Tanggal Lahir</dt>
                  <dd className="font-semibold text-slate-900">{booking.child_birth_date}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Nama Wali</dt>
                  <dd className="font-semibold text-slate-900">{booking.guardian_name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Tanggal Tindakan</dt>
                  <dd className="font-bold text-slate-900">{formatLongDate(booking.visit_date)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Sesi Waktu</dt>
                  <dd className="font-semibold text-slate-900">
                    {booking.session_name} ({formatTime(booking.start_time)} – {formatTime(booking.end_time)} WIB)
                  </dd>
                </div>
                {booking.notes && (
                  <div className="border-t border-slate-100 pt-2 flex justify-between">
                    <dt className="text-slate-500">Catatan</dt>
                    <dd className="italic text-slate-700">{booking.notes}</dd>
                  </div>
                )}
              </dl>

              <div className="mt-6 flex gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cetak Bukti ↓
                </button>
                <button
                  type="button"
                  onClick={() => fetchStatus(form.booking_number, form.guardian_whatsapp)}
                  className="rounded-xl bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-100"
                >
                  Perbarui Status ↻
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
