import { z } from "zod";
import { normalizeWhatsApp } from "@/lib/validations/patient";
import { todayInJakarta } from "@/lib/date";

const whatsappField = z.string().trim().min(1, "Nomor WhatsApp wajib diisi.");

const birthDateField = z.iso
  .date("Tanggal lahir tidak valid.")
  .refine((date) => date <= todayInJakarta(), "Tanggal lahir tidak boleh di masa depan.");

export const sunatBookingSchema = z
  .object({
    slot_id: z.uuid("Sesi jadwal tidak valid."),
    child_name: z
      .string()
      .trim()
      .min(2, "Nama anak minimal 2 karakter.")
      .max(120, "Nama anak maksimal 120 karakter."),
    child_birth_date: birthDateField,
    guardian_name: z
      .string()
      .trim()
      .min(2, "Nama wali minimal 2 karakter.")
      .max(120, "Nama wali maksimal 120 karakter."),
    guardian_whatsapp: whatsappField,
    notes: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional().nullable(),
  })
  .transform((data) => ({
    ...data,
    guardian_whatsapp: normalizeWhatsApp(data.guardian_whatsapp),
  }))
  .refine((data) => /^\+[1-9]\d{7,14}$/.test(data.guardian_whatsapp), {
    path: ["guardian_whatsapp"],
    message: "Gunakan nomor WhatsApp yang valid.",
  });

export const sunatStatusSchema = z
  .object({
    booking_number: z.string().trim().toUpperCase().min(1, "Nomor booking wajib diisi."),
    guardian_whatsapp: whatsappField,
  })
  .transform((data) => ({
    ...data,
    guardian_whatsapp: normalizeWhatsApp(data.guardian_whatsapp),
  }))
  .refine((data) => /^\+[1-9]\d{7,14}$/.test(data.guardian_whatsapp), {
    path: ["guardian_whatsapp"],
    message: "Gunakan nomor WhatsApp yang valid.",
  });

export const sunatStaffActionSchema = z.object({
  booking_id: z.uuid("ID booking tidak valid."),
  action: z.enum(["confirm", "cancel", "complete"], {
    error: "Aksi tidak valid (hanya confirm, cancel, complete).",
  }),
});

export type SunatBookingInput = z.input<typeof sunatBookingSchema>;
export type SunatStatusInput = z.input<typeof sunatStatusSchema>;
export type SunatStaffActionInput = z.infer<typeof sunatStaffActionSchema>;
