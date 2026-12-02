"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function PetugasLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Sudah login? Langsung ke halaman antrean petugas
  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const response = await fetch("/api/staff/me", { cache: "no-store" });
        if (response.ok && !cancelled) router.replace("/petugas/antrean");
      } catch {
        // Tidak terhubung: biarkan form tampil
      }
    }

    checkSession();

    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!password) {
      setError("Kata sandi wajib diisi.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Login gagal.");
        return;
      }

      router.replace("/petugas/antrean");
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <main className="mx-auto flex max-w-md flex-col px-4 py-16">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-teal-700 px-6 py-6 text-center text-white">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
            <p className="mt-3 text-xl font-bold">Klinik Sehat</p>
            <p className="text-sm text-teal-100">Area petugas</p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5 p-6">
            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <label className="block text-sm font-semibold text-slate-800">
              Kata sandi petugas
              <input
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                autoComplete="current-password"
                className="mt-1.5 font-normal"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800"
            >
              {loading ? "Memeriksa..." : "Masuk"}
            </button>

            <div className="border-t border-slate-100 pt-4 text-center">
              <Link href="/" className="text-sm font-semibold text-teal-700 hover:underline">
                ← Kembali ke Halaman Pasien
              </Link>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}