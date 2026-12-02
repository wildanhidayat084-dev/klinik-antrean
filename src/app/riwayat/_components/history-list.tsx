import Link from "next/link";
import type { QueueStatusCode } from "@/lib/queue-status";
import { formatLongDate, formatTime } from "@/lib/format";

export type HistoryItem = {
  registration_number: string;
  queue_number: number;
  visit_date: string;
  service_name: string;
  session_name: string;
  start_time: string;
  end_time: string;
  status_code: QueueStatusCode;
  status_label: string;
};

const BADGE: Record<QueueStatusCode, string> = {
  waiting: "bg-amber-100 text-amber-800",
  called: "bg-teal-100 text-teal-800",
  done: "bg-slate-200 text-slate-700",
  cancelled: "bg-red-100 text-red-700",
};

// Titip nomor pendaftaran dan WhatsApp untuk halaman /status (dibaca sekali lalu dihapus)
function savePrefill(registrationNumber: string, whatsapp: string) {
  try {
    sessionStorage.setItem(
      "klinik-status-prefill",
      JSON.stringify({ registration_number: registrationNumber, whatsapp })
    );
  } catch {
    // Penyimpanan browser tidak tersedia: halaman status tetap bisa diisi manual
  }
}

export function HistoryList({
  items,
  whatsapp,
}: {
  items: HistoryItem[];
  whatsapp: string;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">Riwayat kunjungan</h2>

      {items.length === 0 ? (
        <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          Belum ada riwayat kunjungan.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li
              key={item.registration_number}
              className="rounded-xl border border-slate-200 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{formatLongDate(item.visit_date)}</p>
                  <p className="text-sm text-slate-600">
                    {item.service_name} · Sesi {item.session_name} ·{" "}
                    {formatTime(item.start_time)}–{formatTime(item.end_time)} WIB
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${BADGE[item.status_code]}`}
                >
                  {item.status_label}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <p className="text-slate-500">
                  {item.registration_number} · Antrean{" "}
                  <span className="font-bold text-slate-900">{item.queue_number}</span>
                </p>
                {(item.status_code === "waiting" || item.status_code === "called") && (
                  <Link
                    href="/status"
                    onClick={() => savePrefill(item.registration_number, whatsapp)}
                    className="rounded-lg border border-teal-700 px-3 py-1.5 font-semibold text-teal-800 hover:bg-teal-50"
                  >
                    Lihat status
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}