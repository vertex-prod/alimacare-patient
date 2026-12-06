-- ============================================================================
-- AlimaCare migration 006: scheduled doctor appointments
--
-- Patients book a 30-minute slot from a doctor's duty schedule. The public
-- booking functions are SECURITY DEFINER and whitelist every column, so the
-- anon key cannot read other patients' appointments or write arbitrary rows.
--
-- Idempotent. Run after schema.sql, 001 and 002.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Booking status and readable reference
-- ----------------------------------------------------------------------------
do $$
begin
  create type public.appointment_booking_status as enum (
    'BOOKED',
    'CONFIRMED',
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW'
  );
exception
  when duplicate_object then null;
end $$;

create sequence if not exists public.appointment_reference_seq;

create or replace function public.next_appointment_reference()
returns text
language sql
volatile
as $$
  select 'APT-' || lpad(nextval('public.appointment_reference_seq')::text, 6, '0');
$$;

-- ----------------------------------------------------------------------------
-- 2. Appointments
-- ----------------------------------------------------------------------------
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  reference text not null default public.next_appointment_reference(),
  full_name text not null,
  dob date not null,
  age smallint not null,
  sex public.patient_sex not null,
  contact_number text not null,
  reason text not null,

  doctor_id uuid not null references public.doctors (id) on delete restrict,
  -- Snapshots so the confirmation stays readable if the roster changes.
  doctor_name text not null,
  department text not null,
  room text,

  scheduled_date date not null,
  scheduled_time time not null,
  status public.appointment_booking_status not null default 'BOOKED',
  notes text,
  consent_given boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint appointments_reference_format
    check (reference ~ '^APT-[0-9]{6,}$'),
  constraint appointments_full_name_length
    check (char_length(btrim(full_name)) between 1 and 120),
  constraint appointments_age_range
    check (age between 0 and 150),
  constraint appointments_contact_format
    check (contact_number ~ '^[0-9+() -]{7,20}$'),
  constraint appointments_reason_length
    check (char_length(btrim(reason)) between 1 and 500),
  constraint appointments_department_length
    check (char_length(btrim(department)) between 1 and 120),
  constraint appointments_room_length
    check (room is null or char_length(btrim(room)) <= 120),
  constraint appointments_notes_length
    check (notes is null or char_length(notes) <= 500)
);

comment on table public.appointments
  is 'Scheduled doctor appointments booked by patients.';

comment on column public.appointments.status
  is 'BOOKED and CONFIRMED hold the slot; the other states release it.';

-- A slot can only be held once. Cancelled and no-show appointments release it.
drop index if exists public.appointments_active_slot_idx;
create unique index appointments_active_slot_idx
  on public.appointments (doctor_id, scheduled_date, scheduled_time)
  where status in ('BOOKED', 'CONFIRMED', 'COMPLETED');

create index if not exists appointments_schedule_idx
  on public.appointments (scheduled_date, scheduled_time);

create index if not exists appointments_doctor_schedule_idx
  on public.appointments (doctor_id, scheduled_date, scheduled_time);

create or replace function public.appointments_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_appointments_touch_updated_at on public.appointments;
create trigger trg_appointments_touch_updated_at
  before update on public.appointments
  for each row
  execute function public.appointments_touch_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Public read: bookable doctors and their open slots
-- ----------------------------------------------------------------------------
create or replace function public.appointment_doctors()
returns table (
  id uuid,
  full_name text,
  specialty text,
  department text,
  room text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select d.id, d.full_name, d.specialty, d.department, d.room
  from public.doctors d
  where d.active and d.accepts_patients
  order by d.department, d.full_name;
$$;

-- 30-minute slots for the next p_days days, Manila time. A doctor with no
-- schedule row for a weekday is not bookable that day. Overnight windows are
-- split into the evening head and the next morning's tail.
create or replace function public.appointment_slots(
  p_doctor_id uuid,
  p_days integer default 7
)
returns table (
  slot_date date,
  slot_start time,
  slot_end time
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 7), 1), 14);
  v_today date := (timezone('Asia/Manila', now()))::date;
  v_cutoff timestamp := timezone('Asia/Manila', now()) + interval '1 hour';
  v_offset integer;
  v_date date;
  v_from timestamp;
  v_to timestamp;
  v_slot timestamp;
  r record;
begin
  if not exists (
    select 1
    from public.doctors d
    where d.id = p_doctor_id and d.active and d.accepts_patients
  ) then
    return;
  end if;

  for v_offset in 0 .. v_days - 1 loop
    v_date := v_today + v_offset;

    for r in
      select s.weekday, s.start_time, s.end_time
      from public.doctor_schedules s
      where s.doctor_id = p_doctor_id
    loop
      -- The part of the window that falls on this calendar date.
      if r.weekday = extract(dow from v_date)::integer then
        v_from := v_date::timestamp + r.start_time;

        if r.start_time < r.end_time then
          v_to := v_date::timestamp + r.end_time;
        else
          v_to := v_date::timestamp + interval '24 hours';
        end if;

        v_slot := v_from;

        while v_slot + interval '30 minutes' <= v_to loop
          if v_slot >= v_cutoff
             and not exists (
               select 1
               from public.appointments a
               where a.doctor_id = p_doctor_id
                 and a.scheduled_date = v_slot::date
                 and a.scheduled_time = v_slot::time
                 and a.status in ('BOOKED', 'CONFIRMED', 'COMPLETED')
             ) then
            slot_date := v_slot::date;
            slot_start := v_slot::time;
            slot_end := (v_slot + interval '30 minutes')::time;
            return next;
          end if;

          v_slot := v_slot + interval '30 minutes';
        end loop;
      end if;

      -- Morning tail of an overnight window that started yesterday.
      if r.start_time > r.end_time
         and r.weekday = extract(dow from (v_date - 1))::integer then
        v_from := v_date::timestamp;
        v_to := v_date::timestamp + r.end_time;
        v_slot := v_from;

        while v_slot + interval '30 minutes' <= v_to loop
          if v_slot >= v_cutoff
             and not exists (
               select 1
               from public.appointments a
               where a.doctor_id = p_doctor_id
                 and a.scheduled_date = v_slot::date
                 and a.scheduled_time = v_slot::time
                 and a.status in ('BOOKED', 'CONFIRMED', 'COMPLETED')
             ) then
            slot_date := v_slot::date;
            slot_start := v_slot::time;
            slot_end := (v_slot + interval '30 minutes')::time;
            return next;
          end if;

          v_slot := v_slot + interval '30 minutes';
        end loop;
      end if;
    end loop;
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. Public write: book one appointment
-- ----------------------------------------------------------------------------
create or replace function public.book_appointment(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_doctor public.doctors;
  v_date date;
  v_time time;
  v_dob date;
  v_age integer;
  v_full_name text;
  v_sex text;
  v_contact text;
  v_reason text;
  v_row public.appointments;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Invalid appointment request.';
  end if;

  select d.*
  into v_doctor
  from public.doctors d
  where d.id = (p->>'doctorId')::uuid
    and d.active
    and d.accepts_patients;

  if not found then
    raise exception 'That doctor is not available for appointments.';
  end if;

  v_date := (p->>'date')::date;
  v_time := (p->>'time')::time;
  v_full_name := btrim(coalesce(p->>'fullName', ''));
  v_dob := (p->>'dob')::date;
  v_sex := btrim(coalesce(p->>'sex', ''));
  v_contact := regexp_replace(coalesce(p->>'contactNumber', ''), '[\s()-]', '', 'g');
  v_reason := btrim(coalesce(p->>'reason', ''));

  if v_full_name = '' then
    raise exception 'Full name is required.';
  end if;

  if v_dob is null then
    raise exception 'Date of birth is required.';
  end if;

  if v_sex not in ('Male', 'Female', 'Other') then
    raise exception 'Invalid sex.';
  end if;

  if v_contact !~ '^[0-9+]{7,15}$' then
    raise exception 'Enter a valid contact number.';
  end if;

  if v_reason = '' then
    raise exception 'Please enter the reason for your visit.';
  end if;

  if coalesce((p->>'consentGiven')::boolean, false) is not true then
    raise exception 'Please accept the data privacy consent.';
  end if;

  v_age := extract(year from age(v_date, v_dob))::integer;

  if v_age < 0 or v_age > 150 then
    raise exception 'Date of birth is not valid.';
  end if;

  if not exists (
    select 1
    from public.appointment_slots(v_doctor.id, 7) s
    where s.slot_date = v_date and s.slot_start = v_time
  ) then
    raise exception 'That time slot is no longer available. Please choose another.';
  end if;

  insert into public.appointments (
    full_name,
    dob,
    age,
    sex,
    contact_number,
    reason,
    doctor_id,
    doctor_name,
    department,
    room,
    scheduled_date,
    scheduled_time,
    consent_given
  )
  values (
    v_full_name,
    v_dob,
    v_age,
    v_sex::public.patient_sex,
    v_contact,
    v_reason,
    v_doctor.id,
    v_doctor.full_name,
    v_doctor.department,
    v_doctor.room,
    v_date,
    v_time,
    true
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'reference', v_row.reference,
    'fullName', v_row.full_name,
    'doctorId', v_row.doctor_id,
    'doctorName', v_row.doctor_name,
    'department', v_row.department,
    'room', v_row.room,
    'date', v_row.scheduled_date,
    'time', v_row.scheduled_time,
    'status', v_row.status,
    'createdAt', v_row.created_at
  );
exception
  when unique_violation then
    raise exception 'That time slot was just taken. Please choose another.';
  when invalid_text_representation or invalid_datetime_format then
    raise exception 'Invalid appointment details.';
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. Privileges and Row Level Security
-- ----------------------------------------------------------------------------
revoke all on function public.next_appointment_reference() from public, anon, authenticated;
revoke all on function public.appointment_doctors() from public;
revoke all on function public.appointment_slots(uuid, integer) from public;
revoke all on function public.book_appointment(jsonb) from public;

grant execute on function public.appointment_doctors()
  to anon, authenticated, service_role;
grant execute on function public.appointment_slots(uuid, integer)
  to anon, authenticated, service_role;
grant execute on function public.book_appointment(jsonb)
  to anon, authenticated, service_role;

revoke all on table public.appointments from anon, authenticated;

grant select on public.appointments to authenticated;
grant select, insert, update, delete on public.appointments to service_role;
grant usage, select on sequence public.appointment_reference_seq to service_role;

alter table public.appointments enable row level security;

drop policy if exists appointments_select_staff on public.appointments;
create policy appointments_select_staff on public.appointments
  for select to authenticated
  using (
    public.is_desk_staff()
    or (
      public.staff_role() = 'DOCTOR'
      and doctor_id = public.my_doctor_id()
    )
  );

commit;
