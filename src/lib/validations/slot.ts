import { z } from "zod";
import { todayInJakarta } from "@/lib/date";

export const createSlotSchema = z
  .object({
    service_id: z.uuid("Pilih poli/layanan yang valid."),
    visit_date: z
      .iso.date("Format tanggal tidak valid.")
      .refine((date) => date >= todayInJakarta(), "Tanggal jadwal minimal hari ini."),
    session_name: z
      .string()
      .trim()
      .min(2, "Nama sesi minimal 2 karakter.")
      .max(50, "Nama sesi maksimal 50 karakter."),
    start_time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "Format jam mulai tidak valid (JJ:MM)."),
    end_time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "Format jam selesai tidak valid (JJ:MM)."),
    capacity: z.coerce.number().int().min(1, "Kapasitas minimal 1 pasien."),
  })
  .refine((data) => data.end_time > data.start_time, {
    path: ["end_time"],
    message: "Jam selesai harus lebih akhir dari jam mulai.",
  });

export const updateSlotSchema = z.object({
  slot_id: z.uuid("ID sesi tidak valid."),
  is_active: z.boolean().optional(),
  capacity: z.coerce.number().int().min(1, "Kapasitas minimal 1 pasien.").optional(),
});

export type CreateSlotInput = z.infer<typeof createSlotSchema>;
export type UpdateSlotInput = z.infer<typeof updateSlotSchema>;
