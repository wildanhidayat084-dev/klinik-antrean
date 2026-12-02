-- =====================================================================
-- 08_booking_sunat.sql
-- Booking layanan Sunat (sprint 2: story 1.3.1, 1.3.2, 1.3.3).
--
--   services.booking_only : layanan yang hanya dipesan lewat formulir booking.
--                           Sunat ditandai true.
--   sunat_bookings        : data booking (anak, wali, jadwal, status).
--                           Status: pending -> confirmed -> completed, atau cancelled.
--   slot_availability     : sisa kuota kini menghitung pendaftaran antrean DAN booking.
--   create_sunat_booking  : membuat booking (cek jadwal, kuota, booking ganda).
--   get_sunat_booking_status : pasien/wali mengecek status booking
--                           (nomor booking + WhatsApp wali harus cocok).
--   staff_update_sunat_booking : petugas mengonfirmasi, membatalkan, menyelesaikan.
--   create_appointment    : ditambah penjagaan agar layanan booking_only tidak
--                           bisa didaftarkan lewat jalur antrean biasa.
--
-- Jalankan setelah 01 sampai 07. Aman dijalankan ulang.
-- =====================================================================

-- 1) Penanda layanan khusus booking
alter table public.services
  add column if not exists booking_only boolean not null default false;

update public.services set booking_only = true where name = 'Sunat';

-- 2) Urutan nomor booking -> SNT-2026-1001, SNT-2026-1002, ...
create sequence if not exists public.sunat_booking_seq start 1001;

-- 3) Tabel booking
create table if not exists public.sunat_bookings (
  id                uuid primary key default gen_random_uuid(),
  booking_number    text not null unique,
  slot_id           uuid not null references public.appointment_slots(id),
  child_name        text not null
    check (length(btrim(child_name)) between 2 and 120),
  child_birth_date  date not null
    check (child_birth_date <= current_date),
  guardian_name     text not null
    check (length(btrim(guardian_name)) between 2 and 120),
  guardian_whatsapp text not null
    check (guardian_whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  notes             text
    check (notes is null or length(notes) <= 500),
  status            text not null default 'pending'
    check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists idx_sunat_bookings_slot
  on public.sunat_bookings (slot_id);
create index if not exists idx_sunat_bookings_guardian
  on public.sunat_bookings (guardian_whatsapp);

-- Anak yang sama (wali, tanggal lahir, nama) tidak boleh punya dua booking aktif pada sesi yang sama.
-- Nama dirapikan saat disimpan (spasi berlebih dibuang), jadi huruf besar/kecil dan spasi tidak bisa mengelabui aturan ini.
create unique index if not exists sunat_bookings_child_slot_active_uq
  on public.sunat_bookings (slot_id, guardian_whatsapp, child_birth_date, lower(btrim(child_name)))
  where status <> 'cancelled';

alter table public.sunat_bookings enable row level security;

-- 4) Sisa kuota: pendaftaran antrean + booking yang belum dibatalkan
create or replace view public.slot_availability as
select
  s.id,
  s.service_id,
  s.visit_date,
  s.session_name,
  s.start_time,
  s.end_time,
  s.capacity,
  greatest(
    s.capacity
      - (select count(*) from public.appointments a
          where a.slot_id = s.id and a.status <> 'cancelled')
      - (select count(*) from public.sunat_bookings b
          where b.slot_id = s.id and b.status <> 'cancelled'),
    0
  )::int as remaining
from public.appointment_slots s
where s.is_active;

revoke all on public.slot_availability from public, anon, authenticated;
grant select on public.slot_availability to service_role;

-- 5) Pendaftaran antrean: layanan khusus booking ditolak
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

  -- Layanan yang hanya melalui formulir booking (Sunat) tidak boleh didaftarkan di sini
  if exists (
    select 1 from public.services where id = p_service_id and booking_only
  ) then
    raise exception 'USE_BOOKING_FORM';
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

-- 6) Membuat booking Sunat
create or replace function public.create_sunat_booking(
  p_slot_id           uuid,
  p_child_name        text,
  p_child_birth_date  date,
  p_guardian_name     text,
  p_guardian_whatsapp text,
  p_notes             text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_today   date := (now() at time zone 'Asia/Jakarta')::date;
  v_slot    public.appointment_slots;
  v_service public.services;
  v_used    integer;
  v_booking public.sunat_bookings;
begin
  -- Kunci baris sesi: booking pada sesi yang sama diproses satu per satu
  select * into v_slot
    from public.appointment_slots
   where id = p_slot_id and is_active
   for update;

  if not found then
    raise exception 'SLOT_NOT_FOUND';
  end if;

  -- Hanya sesi milik layanan booking (Sunat) yang aktif
  select * into v_service
    from public.services
   where id = v_slot.service_id and is_active and booking_only;

  if not found then
    raise exception 'SLOT_NOT_FOUND';
  end if;

  if v_slot.visit_date < v_today then
    raise exception 'SLOT_EXPIRED';
  end if;

  select (select count(*) from public.appointments
           where slot_id = p_slot_id and status <> 'cancelled')
       + (select count(*) from public.sunat_bookings
           where slot_id = p_slot_id and status <> 'cancelled')
    into v_used;

  if v_used >= v_slot.capacity then
    raise exception 'SLOT_FULL';
  end if;

  insert into public.sunat_bookings
    (booking_number, slot_id, child_name, child_birth_date,
     guardian_name, guardian_whatsapp, notes)
  values (
    'SNT-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYY')
      || '-' || nextval('public.sunat_booking_seq'),
    p_slot_id,
    regexp_replace(btrim(p_child_name), '\s+', ' ', 'g'),
    p_child_birth_date,
    regexp_replace(btrim(p_guardian_name), '\s+', ' ', 'g'),
    p_guardian_whatsapp,
    nullif(btrim(coalesce(p_notes, '')), '')
  )
  returning * into v_booking;

  return jsonb_build_object(
    'booking_number',    v_booking.booking_number,
    'status',            v_booking.status,
    'child_name',        v_booking.child_name,
    'child_birth_date',  v_booking.child_birth_date,
    'guardian_name',     v_booking.guardian_name,
    'guardian_whatsapp', v_booking.guardian_whatsapp,
    'notes',             v_booking.notes,
    'service_name',      v_service.name,
    'visit_date',        v_slot.visit_date,
    'session_name',      v_slot.session_name,
    'start_time',        v_slot.start_time,
    'end_time',          v_slot.end_time
  );
end;
$$;

-- 7) Wali mengecek status booking (nomor booking + WhatsApp wali harus cocok)
create or replace function public.get_sunat_booking_status(
  p_booking_number    text,
  p_guardian_whatsapp text
)
returns jsonb
language plpgsql
stable
as $$
declare
  v_row record;
begin
  select b.booking_number, b.status, b.child_name, b.child_birth_date,
         b.guardian_name, b.notes,
         sl.visit_date, sl.session_name, sl.start_time, sl.end_time,
         s.name as service_name
    into v_row
    from public.sunat_bookings b
    join public.appointment_slots sl on sl.id = b.slot_id
    join public.services s           on s.id  = sl.service_id
   where b.booking_number    = p_booking_number
     and b.guardian_whatsapp = p_guardian_whatsapp;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'booking_number',   v_row.booking_number,
    'status',           v_row.status,
    'child_name',       v_row.child_name,
    'child_birth_date', v_row.child_birth_date,
    'guardian_name',    v_row.guardian_name,
    'notes',            v_row.notes,
    'service_name',     v_row.service_name,
    'visit_date',       v_row.visit_date,
    'session_name',     v_row.session_name,
    'start_time',       v_row.start_time,
    'end_time',         v_row.end_time
  );
end;
$$;

-- 8) Petugas mengubah status booking
--    confirm  : pending   -> confirmed
--    cancel   : pending / confirmed -> cancelled (kuota sesi kembali tersedia)
--    complete : confirmed -> completed
create or replace function public.staff_update_sunat_booking(
  p_booking_id uuid,
  p_action     text
)
returns jsonb
language plpgsql
as $$
declare
  v_booking public.sunat_bookings;
  v_new     text;
begin
  if p_action not in ('confirm', 'cancel', 'complete') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_ACTION');
  end if;

  select * into v_booking
    from public.sunat_bookings
   where id = p_booking_id
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  v_new := case
    when p_action = 'confirm'  and v_booking.status = 'pending'                     then 'confirmed'
    when p_action = 'cancel'   and v_booking.status in ('pending', 'confirmed')     then 'cancelled'
    when p_action = 'complete' and v_booking.status = 'confirmed'                   then 'completed'
    else null
  end;

  if v_new is null then
    return jsonb_build_object(
      'ok', false, 'code', 'INVALID_TRANSITION', 'status', v_booking.status
    );
  end if;

  update public.sunat_bookings
     set status = v_new, updated_at = now()
   where id = p_booking_id
   returning * into v_booking;

  return jsonb_build_object(
    'ok',             true,
    'status',         v_booking.status,
    'booking_number', v_booking.booking_number
  );
end;
$$;

-- Hanya server kita (service role) yang boleh memanggil fungsi-fungsi ini
revoke execute on function public.create_sunat_booking(uuid, text, date, text, text, text)
  from public, anon, authenticated;
grant execute on function public.create_sunat_booking(uuid, text, date, text, text, text)
  to service_role;

revoke execute on function public.get_sunat_booking_status(text, text)
  from public, anon, authenticated;
grant execute on function public.get_sunat_booking_status(text, text)
  to service_role;

revoke execute on function public.staff_update_sunat_booking(uuid, text)
  from public, anon, authenticated;
grant execute on function public.staff_update_sunat_booking(uuid, text)
  to service_role;
