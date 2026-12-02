"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const MENU = [
  { href: "/petugas/antrean", label: "Daftar antrean" },
  { href: "/petugas/pendaftaran", label: "Pendaftaran pasien" },
  { href: "/petugas/sunat", label: "Booking Sunat" },
  { href: "/petugas/jadwal", label: "Kelola Jadwal" },
];

// Menu bersama untuk semua halaman petugas (kecuali halaman login)
export default function PetugasLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const showMenu = pathname !== "/petugas/login";

  async function handleLogout() {
    try {
      await fetch("/api/staff/logout", { method: "POST" });
    } finally {
      router.replace("/petugas/login");
    }
  }

  return (
    <>
      {showMenu && (
        <nav aria-label="Menu petugas" className="bg-teal-700 print:hidden border-b border-teal-800">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2">
            <div className="flex gap-2">
              {MENU.map((item) => {
                const active = pathname === item.href;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-white text-teal-800 shadow-sm"
                        : "text-white hover:bg-white/15"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="text-xs font-semibold text-teal-100 hover:text-white sm:text-sm flex items-center gap-1"
              >
                <span>Lihat Web Pasien</span>
                <span>↗</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg bg-teal-800 hover:bg-teal-900 px-3 py-1 text-xs font-semibold text-white transition-colors"
              >
                Keluar
              </button>
            </div>
          </div>
        </nav>
      )}
      {children}
    </>
  );
}
