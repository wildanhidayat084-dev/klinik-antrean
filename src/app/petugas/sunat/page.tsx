"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatLongDate, formatTime } from "@/lib/format";

type Slot = {
  id: string;
  visit_date: string;
  session_name: string;
  start_time: string;
  end_time: string;
};

type SunatBookingItem = {
  id: string;
  booking_number: string;
  child_name: string;
  child_birth_date: string;
  guardian_name: string;
  guardian_whatsapp: string;
  notes: string | null;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  created_at: string;
  slot: Slot | null;
};

const STATUS_CONFIG: Record<
  string,
  { label: string; badge: string; border: string }
> = {
  pending: {
    label: "Menunggu Konfirmasi",
    badge: "bg-amber-100 text-amber-800",
    border: "border-amber-200",
  },
  confirmed: {
    label: "Dikonfirmasi",
    badge: "bg-teal-100 text-teal-800",
    border: "border-teal-200",
  },
  completed: {
    label: "Selesai",
    badge: "bg-slate-200 text-slate-800",
    border: "border-slate-200",
  },
  cancelled: {
    label: "Dibatalkan",
    badge: "bg-red-100 text-red-800",
    border: "border-red-200",
  },
};

export default function PetugasSunatPage() {
  const router = useRouter();

  const [items, setItems] = useState<SunatBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionNotice, setActionNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [processingId, setProcessingId] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      try {
        const params = new URLSearchParams();
        if (statusFilter !== "all") params.set("status", statusFilter);

        const response = await fetch(`/api/staff/sunat/bookings?${params}`, {
          cache: "no-store",
        });

        if (cancelled) return;

        if (response.status === 401) {
          router.replace("/petugas/login");
          return;
        }

        const data = await response.json();
        if (!response.ok) {
          setLoadError(data.message || "Gagal memuat daftar booking.");
          return;
        }

        setItems(data.items ?? []);
        setLoadError("");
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

    refresh();

    return () => {
      cancelled = true;
    };
  }, [statusFilter, reloadKey, router]);

  async function handleAction(bookingId: string, action: "confirm" | "cancel" | "complete") {
    setProcessingId(bookingId);
    setActionNotice("");
    setActionError("");

    try {
      const response = await fetch("/api/staff/sunat/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId, action }),
      });

      if (response.status === 401) {
        router.replace("/petugas/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setActionError(data.message || "Gagal memperbarui status booking.");
        return;
      }

      setActionNotice(data.message);
      setReloadKey((prev) => prev + 1);
    } catch {
      setActionError("Terjadi kesalahan saat memproses aksi.");
    } finally {
      setProcessingId("");
    }
  }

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
              <p className="text-xs text-slate-500">Kelola Reservasi Booking Sunat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((prev) => prev + 1)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Segarkan ↻
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Daftar Booking Sunat</h1>
            <p className="mt-1 text-sm text-slate-500">
              Konfirmasi atau batalkan jadwal reservasi sunat yang diajukan oleh wali pasien.
            </p>
          </div>

          {/* Filter Status */}
          <div className="flex items-center gap-2">
            <label htmlFor="filterStatus" className="text-sm font-semibold text-slate-700 whitespace-nowrap">
              Filter Status:
            </label>
            <select
              id="filterStatus"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-teal-700 focus:outline-none focus:ring-1 focus:ring-teal-700"
            >
              <option value="all">Semua Status</option>
              <option value="pending">Menunggu Konfirmasi</option>
              <option value="confirmed">Dikonfirmasi</option>
              <option value="completed">Selesai</option>
              <option value="cancelled">Dibatalkan</option>
            </select>
          </div>
        </div>

        {actionNotice && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {actionNotice}
          </div>
        )}

        {actionError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {actionError}
          </div>
        )}

        {loadError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {loadError}
          </div>
        )}

        {/* List Booking Items */}
        <div className="mt-6 space-y-4">
          {loading && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
              Memuat data booking...
            </div>
          )}

          {!loading && items.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
              <p className="text-base font-semibold">Tidak ada data booking yang sesuai filter.</p>
            </div>
          )}

          {!loading &&
            items.map((item) => {
              const cfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending;
              const isBusy = processingId === item.id;
              const waClean = item.guardian_whatsapp.replace(/\D/g, "");

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border bg-white p-6 shadow-sm transition-all ${cfg.border}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-4">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-400">
                        No. Registrasi
                      </span>
                      <p className="text-xl font-bold text-teal-800">{item.booking_number}</p>
                    </div>
                    <div className="mt-2 sm:mt-0 flex items-center gap-2">
                      <span className={`rounded-xl px-3 py-1 text-xs font-bold ${cfg.badge}`}>
                        {cfg.label}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2 md:grid-cols-3 text-sm">
                    <div>
                      <p className="text-xs font-semibold text-slate-400">Nama Pasien (Anak)</p>
                      <p className="font-bold text-slate-900">{item.child_name}</p>
                      <p className="text-xs text-slate-500">Lahir: {item.child_birth_date}</p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-400">Orang Tua / Wali</p>
                      <p className="font-bold text-slate-900">{item.guardian_name}</p>
                      <a
                        href={`https://wa.me/${waClean}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1 mt-0.5"
                      >
                        <span>WhatsApp: {item.guardian_whatsapp}</span>
                        <span>↗</span>
                      </a>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-400">Jadwal Tindakan</p>
                      {item.slot ? (
                        <>
                          <p className="font-bold text-slate-900">
                            {formatLongDate(item.slot.visit_date)}
                          </p>
                          <p className="text-xs text-slate-500">
                            Sesi {item.slot.session_name} · {formatTime(item.slot.start_time)}–{formatTime(item.slot.end_time)} WIB
                          </p>
                        </>
                      ) : (
                        <p className="italic text-slate-400">Sesi tidak ditemukan</p>
                      )}
                    </div>
                  </div>

                  {item.notes && (
                    <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Catatan: </span>
                      {item.notes}
                    </div>
                  )}

                  {/* Tombol Aksi Kontrol (AC 1.3.3) */}
                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                    {item.status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item.id, "confirm")}
                          className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                        >
                          {isBusy ? "Memproses..." : "Konfirmasi Booking"}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item.id, "cancel")}
                          className="rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          Batalkan Booking
                        </button>
                      </>
                    )}

                    {item.status === "confirmed" && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item.id, "complete")}
                          className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          {isBusy ? "Memproses..." : "Selesaikan Pelayanan"}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item.id, "cancel")}
                          className="rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          Batalkan Booking
                        </button>
                      </>
                    )}

                    {(item.status === "completed" || item.status === "cancelled") && (
                      <span className="text-xs text-slate-400 italic">
                        Tidak ada tindakan lanjutan untuk status ini.
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </main>
    </div>
  );
}
