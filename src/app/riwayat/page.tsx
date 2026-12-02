"use client";

import { useState } from "react";
import Link from "next/link";
import { AppInfoModal } from "@/app/_components/app-info-modal";
import { patientAccessSchema } from "@/lib/validations/patient-access";
import { ProfileCard, type Patient } from "./_components/profile-card";
import { HistoryList, type HistoryItem } from "./_components/history-list";

type FormValues = { whatsapp: string; birth_date: string };
type FormErrors = Partial<Record<keyof FormValues, string>>;

const EMPTY: FormValues = { whatsapp: "", birth_date: "" };

export default function RiwayatPage() {
  const [form, setForm] = useState<FormValues>(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  // Data yang sudah terbukti milik pasien (dipakai lagi untuk memperbarui data)
  const [access, setAccess] = useState<FormValues | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    // Aturan yang sama dengan server
    const parsed = patientAccessSchema.safeParse(form);
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      setErrors({
        whatsapp: fields.whatsapp?.[0],
        birth_date: fields.birth_date?.[0],
      });
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/patient/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json();

      if (!response.ok) {
        setMessage(result.message || "Riwayat belum dapat dimuat.");
        return;
      }

      setAccess(parsed.data);
      setPatient(result.patient);
      setHistory(result.history);
    } catch {
      setMessage("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(fullName: string, gender: string) {
    if (!access) return { ok: false as const, message: "Sesi pencarian berakhir. Cari ulang." };

    try {
      const response = await fetch("/api/patient/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...access, full_name: fullName, gender }),
      });
      const result = await response.json();

      if (!response.ok) {
        return { ok: false as const, message: result.message || "Data belum dapat diperbarui." };
      }

      setPatient(result.patient);
      return { ok: true as const };
    } catch {
      return {
        ok: false as const,
        message: "Tidak dapat terhubung ke server. Periksa koneksi Anda.",
      };
    }
  }

  function handleReset() {
    setAccess(null);
    setPatient(null);
    setHistory([]);
    setForm(EMPTY);
    setErrors({});
    setMessage("");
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
            <Link href="/status" className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100">
              Status antrean
            </Link>
            <AppInfoModal />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-3xl font-bold text-slate-900">Riwayat pendaftaran</h1>
        <p className="mt-1 text-slate-500">
          Masukkan nomor WhatsApp dan tanggal lahir yang Anda gunakan saat mendaftar.
        </p>

        {!patient && (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            {message && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {message}
              </p>
            )}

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

            <div>
              <label className="block text-sm font-semibold text-slate-800">
                Tanggal lahir
                <input
                  type="date"
                  name="birth_date"
                  value={form.birth_date}
                  onChange={handleChange}
                  className="mt-1.5 font-normal"
                  style={invalid("birth_date")}
                />
              </label>
              {errors.birth_date && (
                <p className="mt-1 text-sm text-red-600">{errors.birth_date}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800"
            >
              {loading ? "Memeriksa..." : "Lihat riwayat"}
            </button>
          </form>
        )}

        {patient && access && (
          <div className="mt-6 space-y-6">
            <ProfileCard patient={patient} onSave={handleSave} />
            <HistoryList items={history} whatsapp={access.whatsapp} />

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/"
                className="rounded-xl bg-teal-700 px-6 py-3 text-center font-semibold text-white hover:bg-teal-800"
              >
                Daftar kunjungan baru →
              </Link>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 hover:bg-slate-50"
              >
                Cek dengan nomor lain
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}