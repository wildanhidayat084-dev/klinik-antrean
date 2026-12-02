import { z } from "zod";
import { normalizeWhatsApp } from "@/lib/validations/patient";

export const queueStatusSchema = z
  .object({
    registration_number: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2,5}-\d{4}-\d{1,8}$/, "Format nomor pendaftaran tidak valid."),

    whatsapp: z.string().trim().min(1, "Nomor WhatsApp wajib diisi."),
  })
  .transform((data) => ({
    ...data,
    whatsapp: normalizeWhatsApp(data.whatsapp),
  }))
  .refine((data) => /^\+[1-9]\d{7,14}$/.test(data.whatsapp), {
    path: ["whatsapp"],
    message: "Gunakan nomor WhatsApp yang valid.",
  });