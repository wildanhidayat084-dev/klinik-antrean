"use client";

import { useState } from "react";

export type Patient = {
  full_name: string;
  gender: string;
  birth_date: string;
  whatsapp: string;
};

type SaveResult = { ok: true } | { ok: false; message: string };

// "1990-05-05" -> "5 Mei 1990"
function formatBirthDate(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`)
  );
}

// Data pasien, dengan pilihan memperbarui nama dan jenis kelamin.
// Nomor WhatsApp dan tanggal lahir tidak bisa diubah di sini karena menjadi pembuktian pemilik data.
export function ProfileCard({
  patient,
  onSave,
}: {
  patient: Patient;
  onSave: (fullName: string, gender: string) => Promise<SaveResult>;
}) {
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(patient.full_name);
  const [gender, setGender] = useState(patient.gender);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  function startEditing() {
    setFullName(patient.full_name);
    setGender(patient.gender);
    setError("");
    setSaved(false);
    setEditing(true);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    if (fullName.trim().length < 2) {
      setError("Nama minimal 2 karakter.");
      return;
    }

    setSaving(true);
    setError("");

    const result = await onSave(fullName.trim(), gender);

    setSaving(false);

    if (result.ok) {
      setEditing(false);
      setSaved(true);
    } else {
      setError(result.message);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">Data pasien</h2>
        {!editing && (
          <button
            type="button"
            onClick={startEditing}
            className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Perbarui data
          </button>
        )}
      </div>

      {saved && (
        <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Data berhasil diperbarui.
        </p>
      )}

      {editing ? (
        <form onSubmit={handleSave} noValidate className="mt-4 space-y-4">
          <label className="block text-sm font-semibold text-slate-800">
            Nama lengkap
            <input
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);
                setError("");
              }}
              autoComplete="name"
              className="mt-1.5 font-normal"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Jenis kelamin
            <select
              value={gender}
              onChange={(event) => setGender(event.target.value)}
              className="mt-1.5 font-normal"
            >
              <option value="Laki-laki">Laki-laki</option>
              <option value="Perempuan">Perempuan</option>
            </select>
          </label>
          <p className="text-xs text-slate-500">
            Nomor WhatsApp dan tanggal lahir tidak dapat diubah dari sini.
          </p>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-teal-700 px-5 py-2.5 font-semibold text-white hover:bg-teal-800"
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(false)}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 font-semibold text-slate-800 hover:bg-slate-50"
            >
              Batal
            </button>
          </div>
        </form>
      ) : (
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {[
            ["Nama lengkap", patient.full_name],
            ["Jenis kelamin", patient.gender],
            ["Tanggal lahir", formatBirthDate(patient.birth_date)],
            ["Nomor WhatsApp", patient.whatsapp],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {label}
              </dt>
              <dd className="mt-1 font-bold text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}