"use client";

import { useState } from "react";
import Link from "next/link";

export function AppInfoModal() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Tombol Tanda Seru (!) di Navigasi */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Tentang Aplikasi"
        title="Tentang Aplikasi Klinik Sehat"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-slate-600 font-bold text-sm hover:bg-slate-100 hover:text-slate-900 transition-colors"
      >
        !
      </button>

      {/* Modal Dialog Penjelasan Aplikasi */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            {/* Header Modal */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white font-black text-lg">
                  !
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Tentang Klinik Sehat</h2>
                  <p className="text-xs text-slate-500">Sistem Antrean & Reservasi Faskes Modern</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {/* Penjelasan Aplikasi */}
            <div className="mt-4 space-y-3 text-sm text-slate-600 leading-relaxed">
              <p>
                <strong>Klinik Sehat</strong> adalah sistem informasi antrean dan reservasi mandiri untuk mempermudah pasien mendapatkan layanan medis tanpa antrean fisik yang panjang.
              </p>

              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100 space-y-2 text-xs">
                <p className="font-bold text-slate-800 uppercase tracking-wide">Layanan Pasien Mandiri:</p>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  <li><strong>Antrean Rawat Jalan:</strong> Pendaftaran online mandiri dengan tiket, nomor urut otomatis, dan barcode bukti pendaftaran.</li>
                  <li><strong>Layanan Sunat Khusus:</strong> Reservasi jadwal tindakan sunat anak secara terjadwal (Selasa & Kamis).</li>
                  <li><strong>Status Real-time:</strong> Memantau antrean berjalan langsung dari smartphone.</li>
                  <li><strong>Riwayat Kunjungan:</strong> Mengisi otomatis data diri kunjungan berikutnya cukup menggunakan nomor WhatsApp.</li>
                </ul>
              </div>
            </div>

            {/* Bagian Bawah: Akses Petugas yang Disamarkan Secara Elegan */}
            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-400">
              <span>Sistem Manajemen Antrean Faskes</span>
              <Link
                href="/petugas/login"
                onClick={() => setIsOpen(false)}
                className="rounded-lg px-2.5 py-1 text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition-colors font-medium"
              >
                Akses Petugas →
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
