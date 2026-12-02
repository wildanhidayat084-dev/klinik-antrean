"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppInfoModal } from "@/app/_components/app-info-modal";
import { queueStatusSchema } from "@/lib/validations/queue-status";
import type { QueueStatusCode } from "@/lib/queue-status";
import { currentTimeWib, formatLongDate, formatTime } from "@/lib/format";

type FormValues = { registration_number: string; whatsapp: string };
type FormErrors = Partial<Record<keyof FormValues, string>>;

type QueueInfo = {
  registration_number: string;
  queue_number: number;
  patient_name: string;
  service_name: string;
  visit_date: string;
  session_name: string;
  start_time: string;
  end_time: string;
  ahead_count: number;
  serving_number: number | null;
  status_code: QueueStatusCode;
  status_label: string;
};

const REFRESH_MS = 10_000;
const PREFILL_KEY = "klinik-status-prefill";

const STATUS_STYLE: Record<QueueStatusCode, { badge: string; hint: string }> = {
  waiting: {
    badge: "bg-amber-100 text-amber-800",
    hint: "Silakan menunggu. Halaman ini diperbarui otomatis.",
  },
  called: {
    badge: "bg-teal-100 text-teal-800",
    hint: "Nomor Anda sedang dipanggil. Silakan menuju ruang pelayanan.",
  },
  done: {
    badge: "bg-slate-200 text-slate-700",
    hint: "Pelayanan Anda telah selesai. Terima kasih.",
  },
  cancelled: {
    badge: "bg-red-100 text-red-700",
    hint: "Pendaftaran ini dibatalkan. Hubungi petugas bila perlu.",
  },
};

type LoadResult =
  | { ok: true; queue: QueueInfo }
  | { ok: false; message: string };

// Memanggil API status antrean (dipakai saat submit dan saat pembaruan otomatis)
async function loadQueue(values: FormValues): Promise<LoadResult> {
  try {
    const response = await fetch("/api/queue-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
      cache: "no-store",
    });
    const result = await response.json();

    if (!response.ok) {
      return { ok: false, message: result.message || "Status belum dapat dimuat." };
    }

    return { ok: true, queue: result.queue as QueueInfo };
  } catch {
    return { ok: false, message: "Tidak dapat terhubung ke server. Periksa koneksi Anda." };
  }
}

export default function StatusPage() {
  const [form, setForm] = useState<FormValues>({ registration_number: "", whatsapp: "" });
  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // Data yang dipakai untuk memantau, dan hasil terakhirnya
  const [watching, setWatching] = useState<FormValues | null>(null);
  const [queue, setQueue] = useState<QueueInfo | null>(null);
  const [updatedAt, setUpdatedAt] = useState("");

  const finished = queue?.status_code === "done" || queue?.status_code === "cancelled";

  // Datang dari halaman pendaftaran? Data titipannya dibaca sekali lalu dihapus,
  // dan status langsung ditampilkan tanpa pasien mengetik ulang.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(PREFILL_KEY);
      sessionStorage.removeItem(PREFILL_KEY);
    } catch {
      return;
    }
    if (!saved) return;

    const raw = saved;
    (async () => {
      try {
        const parsed = queueStatusSchema.safeParse(JSON.parse(raw));
        if (!parsed.success) return;

        const result = await loadQueue(parsed.data);
        if (result.ok) {
          setWatching(parsed.data);
          setQueue(result.queue);
          setUpdatedAt(currentTimeWib());
        }
      } catch {
        // Data titipan rusak: abaikan, pasien mengisi form seperti biasa
      }
    })();
  }, []);

  // Perbarui otomatis tiap 10 detik, berhenti kalau antrean sudah selesai/dibatalkan
  useEffect(() => {
    if (!watching || finished) return;

    const timer = setInterval(async () => {
      const result = await loadQueue(watching);
      if (result.ok) {
        setQueue(result.queue);
        setUpdatedAt(currentTimeWib());
      }
    }, REFRESH_MS);

    return () => clearInterval(timer);
  }, [watching, finished]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    // Aturan yang sama dengan server
    const parsed = queueStatusSchema.safeParse(form);
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      setErrors({
        registration_number: fields.registration_number?.[0],
        whatsapp: fields.whatsapp?.[0],
      });
      return;
    }

    setLoading(true);
    const result = await loadQueue(parsed.data);
    setLoading(false);

    if (!result.ok) {
      setMessage(result.message);
      return;
    }

    setWatching(parsed.data);
    setQueue(result.queue);
    setUpdatedAt(currentTimeWib());
  }

  function handleReset() {
    setWatching(null);
    setQueue(null);
    setMessage("");
    setForm({ registration_number: "", whatsapp: "" });
  }

  const invalid = (name: keyof FormValues) =>
    errors[name] ? { borderColor: "#ef4444" } : undefined;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
            <div className="leading-tight">
              <p className="text-lg font-bold text-slate-900">Klinik Sehat</p>
              <p className="text-xs text-slate-500">Layanan kesehatan, lebih mudah</p>
            </div>
          </Link>
          <nav aria-label="Menu navigasi" className="flex flex-wrap items-center gap-1 sm:gap-2 text-sm font-semibold">
            <Link href="/" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Pendaftaran
            </Link>
            <Link href="/sunat" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Layanan Sunat
            </Link>
            <Link href="/riwayat" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Riwayat
            </Link>
            <AppInfoModal />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-3xl font-bold text-slate-900">Status antrean</h1>
        <p className="mt-1 text-slate-500">
          Masukkan nomor pendaftaran dan nomor WhatsApp yang Anda gunakan saat mendaftar.
        </p>

        {!queue && (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            {message && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{message}</p>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-800">
                Nomor pendaftaran
                <input
                  name="registration_number"
                  value={form.registration_number}
                  onChange={handleChange}
                  placeholder="REG-2026-10001"
                  autoComplete="off"
                  className="mt-1.5 font-normal"
                  style={invalid("registration_number")}
                />
              </label>
              {errors.registration_number && (
                <p className="mt-1 text-sm text-red-600">{errors.registration_number}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800">
                Nomor WhatsApp
                <input
                  type="tel"
                  inputMode="tel"
                  name="whatsapp"
                  value={form.whatsapp}
                  onChange={handleChange}
                  placeholder="0812 3456 7890"
                  autoComplete="tel"
                  className="mt-1.5 font-normal"
                  style={invalid("whatsapp")}
                />
              </label>
              {errors.whatsapp && <p className="mt-1 text-sm text-red-600">{errors.whatsapp}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800"
            >
              {loading ? "Memeriksa..." : "Lihat status antrean"}
            </button>
          </form>
        )}

        {queue && (
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="text-center">
              <p className="text-sm text-slate-500">Nomor antrean Anda</p>
              <p className="text-7xl font-bold text-slate-900">{queue.queue_number}</p>
              <span
                className={`mt-3 inline-block rounded-full px-4 py-1.5 text-sm font-semibold ${STATUS_STYLE[queue.status_code].badge}`}
              >
                {queue.status_label}
              </span>
              <p className="mt-3 text-sm text-slate-600">{STATUS_STYLE[queue.status_code].hint}</p>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 px-4 py-3 text-center">
                <p className="text-xs text-slate-500">Menunggu di depan Anda</p>
                <p className="text-2xl font-bold text-slate-900">
                  {queue.status_code === "waiting" ? queue.ahead_count : "-"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-4 py-3 text-center">
                <p className="text-xs text-slate-500">Nomor sedang dipanggil</p>
                <p className="text-2xl font-bold text-slate-900">
                  {queue.serving_number ?? "Belum ada"}
                </p>
              </div>
            </div>

            <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
              {[
                ["Pasien", queue.patient_name],
                ["Layanan", queue.service_name],
                ["Tanggal kunjungan", formatLongDate(queue.visit_date)],
                [
                  "Sesi",
                  `${queue.session_name} · ${formatTime(queue.start_time)}–${formatTime(queue.end_time)} WIB`,
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {label}
                  </dt>
                  <dd className="mt-1 font-bold text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-6 text-xs text-slate-500">
              Diperbarui pukul {updatedAt} WIB.{" "}
              {finished
                ? "Antrean sudah berakhir, pembaruan otomatis dihentikan."
                : "Diperbarui otomatis setiap 10 detik."}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 hover:bg-slate-50"
              >
                Cek antrean lain
              </button>
              <Link
                href="/"
                className="rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800"
              >
                Daftar kunjungan baru →
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}