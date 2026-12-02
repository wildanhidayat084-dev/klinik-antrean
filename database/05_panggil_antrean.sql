-- =====================================================================
-- 05_panggil_antrean.sql
-- Fungsi staff_update_queue: petugas memanggil pasien ('call') dan
-- menyelesaikan pelayanan ('finish'). Aturannya dijaga di database,
-- dan dikunci per layanan per tanggal supaya dua petugas yang menekan
-- tombol bersamaan tidak bisa memanggil dua pasien sekaligus.
--
--   call   : hanya untuk pasien yang menunggu (pending/confirmed/checked_in),
--            dan hanya kalau belum ada pasien lain yang sedang dipanggil
--            pada layanan dan tanggal yang sama  -> status menjadi in_progress
--   finish : hanya untuk pasien yang sedang dipanggil -> status menjadi completed
--
-- Jalankan setelah 01 sampai 04. Aman dijalankan ulang.
-- =====================================================================

create or replace function public.staff_update_queue(
  p_appointment_id uuid,
  p_action         text
)
returns jsonb
language plpgsql
as $$
declare
  v_appt  public.appointments;
  v_other integer;
begin
  if p_action not in ('call', 'finish') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_ACTION');
  end if;

  select * into v_appt from public.appointments where id = p_appointment_id;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- Satu petugas pada satu waktu untuk layanan dan tanggal yang sama
  perform pg_advisory_xact_lock(
    hashtext('panggil-' || v_appt.service_id::text || v_appt.visit_date::text)
  );

  -- Baca ulang setelah kunci didapat, supaya statusnya pasti yang terbaru
  select * into v_appt
    from public.appointments
   where id = p_appointment_id
   for update;

  if p_action = 'call' then
    if v_appt.status not in ('pending', 'confirmed', 'checked_in') then
      return jsonb_build_object(
        'ok', false, 'code', 'NOT_WAITING', 'status', v_appt.status
      );
    end if;

    select x.queue_number into v_other
      from public.appointments x
     where x.service_id = v_appt.service_id
       and x.visit_date = v_appt.visit_date
       and x.status     = 'in_progress'
     order by x.queue_number
     limit 1;

    if found then
      return jsonb_build_object(
        'ok', false, 'code', 'BUSY', 'queue_number', v_other
      );
    end if;

    update public.appointments
       set status = 'in_progress'
     where id = p_appointment_id
     returning * into v_appt;

  else -- finish
    if v_appt.status <> 'in_progress' then
      return jsonb_build_object(
        'ok', false, 'code', 'NOT_CALLED', 'status', v_appt.status
      );
    end if;

    update public.appointments
       set status = 'completed'
     where id = p_appointment_id
     returning * into v_appt;
  end if;

  return jsonb_build_object(
    'ok',           true,
    'status',       v_appt.status,
    'queue_number', v_appt.queue_number
  );
end;
$$;

-- Hanya server kita (service role) yang boleh memanggil fungsi ini
revoke execute on function public.staff_update_queue(uuid, text)
  from public, anon, authenticated;
grant execute on function public.staff_update_queue(uuid, text)
  to service_role;