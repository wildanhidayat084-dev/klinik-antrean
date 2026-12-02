-- =====================================================================
-- 07_riwayat_pasien.sql
-- Riwayat pendaftaran pasien dan pembaruan data (story 1.1.4).
--
--   create_appointment    : diperbarui. Pasien lama yang tanggal lahirnya cocok
--                           dan mengisi nama/jenis kelamin berbeda -> datanya
--                           diperbarui. Selain itu perilakunya sama seperti sebelumnya.
--   get_patient_history   : data pasien + riwayat kunjungan (terbaru dulu, maks. 50),
--                           hanya kalau nomor WhatsApp DAN tanggal lahir cocok.
--   update_patient_profile: memperbarui nama dan jenis kelamin, dengan syarat
--                           yang sama (WhatsApp dan tanggal lahir cocok).
--
-- Jalankan setelah 01 sampai 06. Aman dijalankan ulang.
-- =====================================================================

create or replace function public.create_appointment(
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
  v_today      date := (now() at time zone 'Asia/Jakarta')::date;
  v_slot       public.appointment_slots;
  v_booked     integer;
  v_patient    public.patients;
  v_queue      integer;
  v_reg        text;
  v_appt       public.appointments;
  v_service    text;
begin
  -- Kunci baris sesi: pendaftar di sesi yang sama diproses satu per satu
  select * into v_slot
    from public.appointment_slots
   where id = p_slot_id and service_id = p_service_id and is_active
   for update;

  if not found then
    raise exception 'SLOT_NOT_FOUND';
  end if;

  if v_slot.visit_date < v_today then
    raise exception 'SLOT_EXPIRED';
  end if;

  select count(*) into v_booked
    from public.appointments
   where slot_id = p_slot_id and status <> 'cancelled';

  if v_booked >= v_slot.capacity then
    raise exception 'SLOT_FULL';
  end if;

  -- Pasien lama (nomor WhatsApp sama) dipakai ulang, tidak dibuat ulang.
  -- Nama dan jenis kelamin diperbarui HANYA kalau tanggal lahir yang diisi cocok
  -- dengan data tersimpan (tanggal lahir menjadi pembuktian pemilik nomor).
  -- Kalau tanggal lahir berbeda, data lama dipakai apa adanya dan tidak ditimpa.
  select * into v_patient from public.patients where whatsapp = p_whatsapp;

  if not found then
    insert into public.patients (full_name, gender, birth_date, whatsapp)
    values (p_full_name, p_gender, p_birth_date, p_whatsapp)
    returning * into v_patient;
  elsif v_patient.birth_date = p_birth_date
    and (v_patient.full_name <> p_full_name or v_patient.gender <> p_gender) then
    update public.patients
       set full_name  = p_full_name,
           gender     = p_gender,
           updated_at = now()
     where id = v_patient.id
     returning * into v_patient;
  end if;

  -- Nomor antrean urut per layanan per tanggal kunjungan (lintas sesi)
  perform pg_advisory_xact_lock(hashtext(p_service_id::text || v_slot.visit_date::text));

  select coalesce(max(queue_number), 0) + 1 into v_queue
    from public.appointments
   where service_id = p_service_id and visit_date = v_slot.visit_date;

  v_reg := 'REG-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYY')
           || '-' || nextval('public.registration_number_seq');

  insert into public.appointments
    (registration_number, patient_id, service_id, slot_id, visit_date, queue_number)
  values
    (v_reg, v_patient.id, p_service_id, p_slot_id, v_slot.visit_date, v_queue)
  returning * into v_appt;

  select name into v_service from public.services where id = p_service_id;

  return jsonb_build_object(
    'appointment_id',      v_appt.id,
    'registration_number', v_appt.registration_number,
    'queue_number',        v_appt.queue_number,
    'status',              v_appt.status,
    'patient_name',        v_patient.full_name,
    'service_name',        v_service,
    'visit_date',          v_appt.visit_date,
    'session_name',        v_slot.session_name,
    'start_time',          v_slot.start_time,
    'end_time',            v_slot.end_time
  );
end;
$$;

revoke execute on function public.create_appointment(text, text, date, text, uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.create_appointment(text, text, date, text, uuid, uuid)
  to service_role;

-- Data pasien + riwayat. Mengembalikan null kalau WhatsApp dan tanggal lahir tidak cocok.
create or replace function public.get_patient_history(
  p_whatsapp   text,
  p_birth_date date
)
returns jsonb
language plpgsql
stable
as $$
declare
  v_patient public.patients;
  v_history jsonb;
begin
  select * into v_patient
    from public.patients
   where whatsapp = p_whatsapp
     and birth_date = p_birth_date;

  if not found then
    return null;
  end if;

  select coalesce(
           jsonb_agg(to_jsonb(t) order by t.visit_date desc, t.created_at desc),
           '[]'::jsonb
         )
    into v_history
    from (
      select a.registration_number,
             a.queue_number,
             a.status,
             a.visit_date,
             a.created_at,
             s.name          as service_name,
             sl.session_name,
             sl.start_time,
             sl.end_time
        from public.appointments a
        join public.services s           on s.id  = a.service_id
        join public.appointment_slots sl on sl.id = a.slot_id
       where a.patient_id = v_patient.id
       order by a.visit_date desc, a.created_at desc
       limit 50
    ) t;

  return jsonb_build_object(
    'patient', jsonb_build_object(
      'full_name',  v_patient.full_name,
      'gender',     v_patient.gender,
      'birth_date', v_patient.birth_date,
      'whatsapp',   v_patient.whatsapp
    ),
    'history', v_history
  );
end;
$$;

-- Memperbarui nama dan jenis kelamin. Mengembalikan null kalau tidak cocok.
create or replace function public.update_patient_profile(
  p_whatsapp   text,
  p_birth_date date,
  p_full_name  text,
  p_gender     text
)
returns jsonb
language plpgsql
as $$
declare
  v_patient public.patients;
begin
  update public.patients
     set full_name  = p_full_name,
         gender     = p_gender,
         updated_at = now()
   where whatsapp   = p_whatsapp
     and birth_date = p_birth_date
   returning * into v_patient;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'patient', jsonb_build_object(
      'full_name',  v_patient.full_name,
      'gender',     v_patient.gender,
      'birth_date', v_patient.birth_date,
      'whatsapp',   v_patient.whatsapp
    )
  );
end;
$$;

-- Hanya server kita (service role) yang boleh memanggil fungsi-fungsi ini
revoke execute on function public.get_patient_history(text, date)
  from public, anon, authenticated;
grant execute on function public.get_patient_history(text, date)
  to service_role;

revoke execute on function public.update_patient_profile(text, date, text, text)
  from public, anon, authenticated;
grant execute on function public.update_patient_profile(text, date, text, text)
  to service_role;