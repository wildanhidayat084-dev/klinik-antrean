"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { QueueStatusCode } from "@/lib/queue-status";
import { currentTimeWib, formatLongDate, formatTime } from "@/lib/format";

type Item = {
  id: string;
  registration_number: string;
  queue_number: number;
  status_code: QueueStatusCode;
  status_label: string;
  service_id: string;
  service_name: string;
  patient_name: string;
  session_name: string;
  start_time: string;
  end_time: string;
};

type Service = { id: string; name: string };

type FetchResult =
  | { kind: "ok"; date: string; items: Item[] }
  | { kind: "unauthorized" }
  | { kind: "error"; message: string };

const REFRESH_MS = 5_000;

const BADGE: Record<QueueStatusCode, string> = {
  waiting: "bg-amber-100 text-amber-800",
  called: "bg-teal-100 text-teal-800",
  done: "bg-slate-200 text-slate-700",
  cancelled: "bg-red-100 text-red-700",
};

async function fetchQueue(date: string, serviceId: string): Promise<FetchResult> {
  try {
    const params = new URLSearchParams();
    if (date) params.set("date", date);
    if (serviceId) params.set("service_id", serviceId);

    const response = await fetch(`/api/staff/queue?${params}`, { cache: "no-store" });
    if (response.status === 401) return { kind: "unauthorized" };

    const result = await response.json();
    if (!response.ok) {
      return { kind: "error", message: result.message || "Daftar antrean belum dapat dimuat." };
    }

    return { kind: "ok", date: result.date, items: result.items as Item[] };
  } catch {
    return { kind: "error", message: "Tidak dapat terhubung ke server. Periksa koneksi Anda." };
  }
}

export default function PetugasAntreanPage() {
  const router = useRouter();

  const [date, setDate] = useState(""); // kosong = hari ini (ditentukan server)
  const [serviceId, setServiceId] = useState("");
  const [serverDate, setServerDate] = useState("");
  const [services, setServices] = useState<Service[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(""); // gagal memuat daftar
  const [actionError, setActionError] = useState(""); // aksi ditolak server
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Daftar layanan untuk filter
  useEffect(() => {
    let cancelled = false;

    async function loadServices() {
      try {
        const response = await fetch("/api/services");
        const result = await response.json();
        if (response.ok && !cancelled) setServices(result.services ?? []);
      } catch {
        // Filter layanan tidak tersedia, daftar tetap bisa dipakai
      }
    }

    loadServices();

    return () => {
      cancelled = true;
    };
  }, []);

  // Muat daftar antrean, lalu perbarui otomatis tiap 5 detik
  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      const result = await fetchQueue(date, serviceId);
      if (cancelled) return;

      if (result.kind === "unauthorized") {
        router.replace("/petugas/login");
        return;
      }

      if (result.kind === "error") {
        setLoadError(result.message);
        return;
      }

      setLoadError("");
      setItems(result.items);
      setServerDate(result.date);
      setLoaded(true);
      setUpdatedAt(currentTimeWib());
    }

    refresh();
    const timer = setInterval(refresh, REFRESH_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [date, serviceId, reloadKey, router]);

  async function handleAction(item: Item, action: "call" | "finish") {
    if (busyId) return;

    setBusyId(item.id);
    setNotice("");
    setActionError("");

    try {
      const response = await fetch("/api/staff/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointment_id: item.id, action }),
      });

      if (response.status === 401) {
        router.replace("/petugas/login");
        return;
      }

      const result = await response.json();

      if (response.ok) {
        setNotice(result.message);
      } else {
        setActionError(result.message || "Antrean belum dapat diperbarui.");
      }
    } catch {
      setActionError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setBusyId("");
      setReloadKey((key) => key + 1); // segarkan daftar sekarang juga
    }
  }

  async function handleLogout() {
    try {
      await fetch("/api/staff/logout", { method: "POST" });
    } finally {
      router.replace("/petugas/login");
    }
  }

  const sorted = [...items].sort(
    (a, b) =>
      a.service_name.localeCompare(b.service_name) || a.queue_number - b.queue_number
  );
  const called = sorted.filter((item) => item.status_code === "called");
  const busyServices = new Set(called.map((item) => item.service_id));
  const count = (code: QueueStatusCode) =>
    items.filter((item) => item.status_code === code).length;

  const shownDate = date || serverDate;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
            <div className="leading-tight">
              <p className="text-lg font-bold text-slate-900">Klinik Sehat</p>
              <p className="text-xs text-slate-500">Area petugas</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Keluar
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-3xl font-bold text-slate-900">Daftar antrean</h1>
        <p className="mt-1 text-slate-500">
          {shownDate ? formatLongDate(shownDate) : "Memuat..."}
        </p>

        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end">
          <label className="block text-sm font-semibold text-slate-800">
            Tanggal
            <input
              type="date"
              value={shownDate}
              onChange={(event) => setDate(event.target.value)}
              className="mt-1.5 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Layanan
            <select
              value={serviceId}
              onChange={(event) => setServiceId(event.target.value)}
              className="mt-1.5 font-normal"
            >
              <option value="">Semua layanan</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-slate-500 sm:ml-auto">
            {updatedAt ? `Diperbarui pukul ${updatedAt} WIB, otomatis tiap 5 detik.` : ""}
          </p>
        </div>

        {loadError && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {loadError}
          </p>
        )}
        {actionError && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {actionError}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </p>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {(
            [
              ["Menunggu", count("waiting")],
              ["Sedang dipanggil", count("called")],
              ["Selesai", count("done")],
            ] as const
          ).map(([label, total]) => (
            <div key={label} className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
              <p className="text-3xl font-bold text-slate-900">{total}</p>
            </div>
          ))}
        </div>

        <section className="mt-6 rounded-2xl border border-teal-200 bg-teal-50 p-5">
          <h2 className="font-bold text-slate-900">Sedang dipanggil</h2>
          {called.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">Belum ada pasien yang dipanggil.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {called.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4">
                    <span className="text-5xl font-bold text-teal-700">{item.queue_number}</span>
                    <div>
                      <p className="font-bold text-slate-900">{item.patient_name}</p>
                      <p className="text-sm text-slate-500">
                        {item.service_name} · {item.session_name}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleAction(item, "finish")}
                    className="rounded-xl bg-teal-700 px-5 py-2.5 font-semibold text-white hover:bg-teal-800"
                  >
                    Selesai pelayanan
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {!loaded && !loadError ? (
            <p className="p-6 text-sm text-slate-500">Memuat antrean...</p>
          ) : sorted.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">Belum ada antrean pada tanggal ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">No</th>
                    <th className="px-4 py-3">Pasien</th>
                    <th className="px-4 py-3">Layanan</th>
                    <th className="px-4 py-3">Sesi</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((item) => (
                    <tr key={item.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 text-xl font-bold text-slate-900">
                        {item.queue_number}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{item.patient_name}</p>
                        <p className="text-xs text-slate-500">{item.registration_number}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{item.service_name}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {item.session_name}
                        {item.start_time && (
                          <span className="block text-xs text-slate-500">
                            {formatTime(item.start_time)}–{formatTime(item.end_time)} WIB
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${BADGE[item.status_code]}`}
                        >
                          {item.status_label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.status_code === "waiting" && (
                          <button
                            type="button"
                            disabled={busyId === item.id || busyServices.has(item.service_id)}
                            onClick={() => handleAction(item, "call")}
                            title={
                              busyServices.has(item.service_id)
                                ? "Selesaikan pasien yang sedang dipanggil dulu"
                                : undefined
                            }
                            className="rounded-xl bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                          >
                            Panggil
                          </button>
                        )}
                        {item.status_code === "called" && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleAction(item, "finish")}
                            className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            Selesai
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}