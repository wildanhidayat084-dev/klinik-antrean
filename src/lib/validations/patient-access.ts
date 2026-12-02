import { z } from "zod";
import { normalizeWhatsApp } from "@/lib/validations/patient";
import { todayInJakarta } from "@/lib/date";

const whatsappField = z.string().trim().min(1, "Nomor WhatsApp wajib diisi.");

const birthDateField = z.iso
  .date("Tanggal lahir tidak valid.")
  .refine((date) => date <= todayInJakarta(), "Tanggal lahir tidak boleh di masa depan.");

function normalize<T extends { whatsapp: string }>(data: T): T {
  return { ...data, whatsapp: normalizeWhatsApp(data.whatsapp) };
}

function hasValidWhatsapp(data: { whatsapp: string }): boolean {
  return /^\+[1-9]\d{7,14}$/.test(data.whatsapp);
}

const whatsappIssue = {
  path: ["whatsapp"],
  message: "Gunakan nomor WhatsApp yang valid.",
};

// Membuka data dan riwayat: nomor WhatsApp + tanggal lahir
export const patientAccessSchema = z
  .object({ whatsapp: whatsappField, birth_date: birthDateField })
  .transform(normalize)
  .refine(hasValidWhatsapp, whatsappIssue);

// Memperbarui data: pembuktian yang sama, ditambah nama dan jenis kelamin baru
export const patientUpdateSchema = z
  .object({
    whatsapp: whatsappField,
    birth_date: birthDateField,
    full_name: z
      .string()
      .trim()
      .min(2, "Nama minimal 2 karakter.")
      .max(120, "Nama maksimal 120 karakter."),
    gender: z.enum(["Laki-laki", "Perempuan"], { error: "Pilih jenis kelamin." }),
  })
  .transform(normalize)
  .refine(hasValidWhatsapp, whatsappIssue);