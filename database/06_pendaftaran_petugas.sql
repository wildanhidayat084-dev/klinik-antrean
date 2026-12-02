-- =====================================================================
-- 06_pendaftaran_petugas.sql
-- Fungsi staff_register_walkin: petugas mendaftarkan pasien yang datang
-- langsung. Memakai fungsi create_appointment yang sama dengan
-- pendaftaran online (cek kuota, pasien lama dipakai ulang tanpa
-- menimpa datanya, nomor antrean urut per layanan per tanggal), lalu
-- menandai pendaftarannya berasal dari petugas.
-- Jalankan setelah 01 sampai 05. Aman dijalankan ulang.
-- =====================================================================

create or replace function public.staff_register_walkin(
  p_full_name  text,
  p_gender     text,
  p_birth_date date,
  p_whatsapp   text,
  p_service_id uuid,
  p_slot_id    uuid
)
returns jsonb
language plpgsql
as $$
declare
  v_result jsonb;
begin
  v_result := public.create_appointment(
    p_full_name, p_gender, p_birth_date, p_whatsapp, p_service_id, p_slot_id
  );

  update public.appointments
     set registration_source = 'staff'
   where id = (v_result->>'appointment_id')::uuid;

  return v_result || jsonb_build_object('registration_source', 'staff');
end;
$$;

-- Hanya server kita (service role) yang boleh memanggil fungsi ini
revoke execute on function public.staff_register_walkin(text, text, date, text, uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.staff_register_walkin(text, text, date, text, uuid, uuid)
  to service_role;