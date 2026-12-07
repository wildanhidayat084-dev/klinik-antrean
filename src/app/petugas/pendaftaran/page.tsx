"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { normalizeWhatsApp } from "@/lib/validations/patient";
import { todayInJakarta } from "@/lib/date";
import { TicketCard, type Appointment } from "./_components/ticket-card";
import { SlotPicker, type Slot } from "./_components/slot-picker";

type Patient = { full_name: string; gender: string; birth_date: string; whatsapp: string };
type NewPatient = { full_name: string; gender: string; birth_date: string };
type Service = { id: string; name: string };
type SlotResult = { serviceId: string; slots: Slot[]; error?: string };
type Searched = { whatsapp: string; patient: Patient | null };

const EMPTY_PATIENT: NewPatient = { full_name: "", gender: "", birth_date: "" };

// "1990-05-05" -> "5 Mei 1990"
function formatBirthDate(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`)
  );
}

export default function PetugasPendaftaranPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);

  // 1. Cari pasien
  const [whatsapp, setWhatsapp] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searched, setSearched] = useState<Searched | null>(null);
  const [newPatient, setNewPatient] = useState<NewPatient>(EMPTY_PATIENT);
  const [patientErrors, setPatientErrors] = useState<Partial<Record<keyof NewPatient, string>>>({});

  // 2. Layanan dan sesi hari ini
  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [slotResult, setSlotResult] = useState<SlotResult | null>(null);
  const [slotsVersion, setSlotsVersion] = useState(0);
  const [slotId, setSlotId] = useState("");

  // 3. Kirim
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState<Appointment | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const meRes = await fetch("/api/staff/me", { cache: "no-store" });
        if (meRes.status === 401 || !meRes.ok) {
          router.replace("/petugas/login");
          return;
        }
        if (!cancelled) setAuthChecked(true);

        const response = await fetch("/api/services");
        const data = await response.json();
        if (response.ok && !cancelled) setServices(data.services ?? []);
      } catch {
        // Daftar layanan gagal dimuat: pilihan layanan kosong
      }
    }

    init();

    return () => {
      cancelled = true;
    };
  }, [router]);

  // Ambil sesi hari ini setiap kali layanan dipilih
  useEffect(() => {
    if (!serviceId) return;

    let cancelled = false;

    async function loadSlots() {
      try {
        const response = await fetch(`/api/staff/slots?service_id=${serviceId}`, {
          cache: "no-store",
        });

        if (response.status === 401) {
          router.replace("/petugas/login");
          return;
        }

        const data = await response.json();

        if (!cancelled) {
          setSlotResult(
            response.ok
              ? { serviceId, slots: data.slots ?? [] }
              : { serviceId, slots: [], error: data.message || "Sesi belum dapat dimuat." }
          );
        }
      } catch {
        if (!cancelled) {
          setSlotResult({
            serviceId,
            slots: [],
            error: "Tidak dapat terhubung ke server. Periksa koneksi Anda.",
          });
        }
      }
    }

    loadSlots();

    return () => {
      cancelled = true;
    };
  }, [serviceId, slotsVersion, router]);

  const found = searched?.patient ?? null;
  const isNew = searched !== null && found === null;

  const slotsReady = slotResult?.serviceId === serviceId;
  const loadingSlots = serviceId !== "" && !slotsReady;
  const slots = slotsReady ? (slotResult?.slots ?? []) : [];
  const slotsError = slotsReady ? (slotResult?.error ?? "") : "";
  const chosenSlot = slots.find((slot) => slot.id === slotId && !slot.is_full);
  const selectedService = services.find((service) => service.id === serviceId);

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearchError("");

    const normalized = normalizeWhatsApp(whatsapp);
    if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
      setSearchError("Gunakan nomor WhatsApp yang valid.");
      return;
    }

    setSearching(true);

    try {
      const response = await fetch(
        `/api/staff/patients?whatsapp=${encodeURIComponent(normalized)}`,
        { cache: "no-store" }
      );

      if (response.status === 401) {
        router.replace("/petugas/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setSearchError(data.message || "Pencarian pasien belum dapat diproses.");
        return;
      }

      setSearched({ whatsapp: data.whatsapp, patient: data.patient });
      setNewPatient(EMPTY_PATIENT);
      setPatientErrors({});
      setSubmitError("");
    } catch {
      setSearchError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setSearching(false);
    }
  }

  // Mengubah nomor setelah mencari berarti hasil pencarian lama tidak berlaku lagi
  function handleWhatsappChange(event: React.ChangeEvent<HTMLInputElement>) {
    setWhatsapp(event.target.value);
    setSearchError("");
    setSearched(null);
  }

  function handleNewPatientChange(
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    const { name, value } = event.target;
    setNewPatient((prev) => ({ ...prev, [name]: value }));
    setPatientErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  function handleServiceChange(event: React.ChangeEvent<HTMLSelectElement>) {
    setServiceId(event.target.value);
    setSlotId("");
    setSubmitError("");
  }

  async function handleSubmit() {
    if (!searched || !chosenSlot || submitting) return;

    let patient: NewPatient;

    if (found) {
      patient = {
        full_name: found.full_name,
        gender: found.gender,
        birth_date: found.birth_date,
      };
    } else {
      const errors: Partial<Record<keyof NewPatient, string>> = {};
      if (newPatient.full_name.trim().length < 2) errors.full_name = "Nama minimal 2 karakter.";
      if (newPatient.gender !== "Laki-laki" && newPatient.gender !== "Perempuan") {
        errors.gender = "Pilih jenis kelamin.";
      }
      if (!newPatient.birth_date) {
        errors.birth_date = "Tanggal lahir wajib diisi.";
      } else if (newPatient.birth_date > todayInJakarta()) {
        errors.birth_date = "Tanggal lahir tidak boleh di masa depan.";
      }

      setPatientErrors(errors);
      if (Object.keys(errors).length > 0) return;

      patient = { ...newPatient, full_name: newPatient.full_name.trim() };
    }

    setSubmitting(true);
    setSubmitError("");

    try {
      const response = await fetch("/api/staff/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...patient,
          whatsapp: searched.whatsapp,
          service_id: serviceId,
          slot_id: chosenSlot.id,
        }),
      });

      if (response.status === 401) {
        router.replace("/petugas/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setSubmitError(data.message || "Pendaftaran gagal diproses.");
        // Sesi penuh atau tidak tersedia: muat ulang supaya tampilannya terbaru
        if (response.status === 409 || response.status === 400) {
          setSlotsVersion((version) => version + 1);
        }
        return;
      }

      setResult(data.appointment as Appointment);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setWhatsapp("");
    setSearched(null);
    setSearchError("");
    setNewPatient(EMPTY_PATIENT);
    setPatientErrors({});
    setServiceId("");
    setSlotResult(null);
    setSlotId("");
    setSubmitError("");
    setResult(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const card = "rounded-2xl border border-slate-200 bg-white p-6 shadow-sm";

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Memeriksa sesi petugas...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 print:min-h-0 print:bg-white">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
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
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 print:p-0">
        {result ? (
          <>
            <div className="print:hidden">
              <h1 className="text-3xl font-bold text-slate-900">Pasien berhasil didaftarkan</h1>
              <p className="mt-1 text-slate-500">
                Berikan nomor antrean ini kepada pasien, dan minta menunggu dipanggil.
              </p>
            </div>

            <TicketCard appointment={result} />

            <div className="mt-6 flex flex-col gap-3 sm:flex-row print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800"
              >
                Cetak nomor antrean
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-800 hover:bg-slate-50"
              >
                Daftarkan pasien lain
              </button>
              <Link
                href="/petugas/antrean"
                className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-center font-semibold text-slate-800 hover:bg-slate-50 sm:ml-auto"
              >
                Lihat daftar antrean
              </Link>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold text-slate-900">Pendaftaran pasien</h1>
            <p className="mt-1 text-slate-500">
              Untuk pasien yang datang langsung ke klinik.
            </p>

            <form onSubmit={handleSearch} noValidate className={`mt-6 ${card}`}>
              <h2 className="text-lg font-bold text-slate-900">1. Cari pasien</h2>
              <p className="text-sm text-slate-500">
                Masukkan nomor WhatsApp pasien. Pasien lama tidak perlu diisi ulang.
              </p>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="block flex-1 text-sm font-semibold text-slate-800">
                  Nomor WhatsApp
                  <input
                    type="tel"
                    inputMode="tel"
                    value={whatsapp}
                    onChange={handleWhatsappChange}
                    placeholder="0812 3456 7890"
                    autoComplete="off"
                    className="mt-1.5 font-normal"
                  />
                </label>
                <button
                  type="submit"
                  disabled={searching}
                  className="rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800"
                >
                  {searching ? "Mencari..." : "Cari"}
                </button>
              </div>

              {searchError && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {searchError}
                </p>
              )}

              {found && (
                <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                    Pasien lama ditemukan
                  </p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{found.full_name}</p>
                  <p className="text-sm text-slate-600">
                    {found.gender} · {formatBirthDate(found.birth_date)} · {found.whatsapp}
                  </p>
                </div>
              )}

              {isNew && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                    Pasien baru, lengkapi data
                  </p>

                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-semibold text-slate-800">
                        Nama lengkap
                        <input
                          name="full_name"
                          value={newPatient.full_name}
                          onChange={handleNewPatientChange}
                          autoComplete="off"
                          className="mt-1.5 font-normal"
                        />
                      </label>
                      {patientErrors.full_name && (
                        <p className="mt-1 text-sm text-red-600">{patientErrors.full_name}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800">
                        Jenis kelamin
                        <select
                          name="gender"
                          value={newPatient.gender}
                          onChange={handleNewPatientChange}
                          className="mt-1.5 font-normal"
                        >
                          <option value="">Pilih jenis kelamin</option>
                          <option value="Laki-laki">Laki-laki</option>
                          <option value="Perempuan">Perempuan</option>
                        </select>
                      </label>
                      {patientErrors.gender && (
                        <p className="mt-1 text-sm text-red-600">{patientErrors.gender}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800">
                        Tanggal lahir
                        <input
                          type="date"
                          name="birth_date"
                          value={newPatient.birth_date}
                          onChange={handleNewPatientChange}
                          className="mt-1.5 font-normal"
                        />
                      </label>
                      {patientErrors.birth_date && (
                        <p className="mt-1 text-sm text-red-600">{patientErrors.birth_date}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </form>

            <section className={`mt-6 ${card}`}>
              <h2 className="text-lg font-bold text-slate-900">2. Layanan dan sesi hari ini</h2>

              <label className="mt-4 block text-sm font-semibold text-slate-800 sm:max-w-xs">
                Jenis layanan
                <select
                  value={serviceId}
                  onChange={handleServiceChange}
                  className="mt-1.5 font-normal"
                >
                  <option value="">Pilih layanan</option>
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name}
                    </option>
                  ))}
                </select>
              </label>

              {serviceId && (
                <div className="mt-4">
                  {loadingSlots ? (
                    <p className="text-sm text-slate-500">Memuat sesi...</p>
                  ) : slotsError ? (
                    <p role="alert" className="text-sm text-red-600">
                      {slotsError}
                    </p>
                  ) : slots.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                      Belum ada sesi hari ini untuk {selectedService?.name ?? "layanan ini"}.
                    </p>
                  ) : (
                    <SlotPicker
                      slots={slots}
                      chosenId={chosenSlot?.id}
                      onChoose={setSlotId}
                    />
                  )}
                </div>
              )}
            </section>

            {submitError && (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {submitError}
              </p>
            )}

            <div className="mt-6">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!searched || !chosenSlot || submitting}
                className="w-full rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800 sm:w-auto"
              >
                {submitting ? "Menyimpan..." : "Daftarkan pasien"}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}