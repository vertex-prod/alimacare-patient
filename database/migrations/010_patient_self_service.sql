-- ============================================================================
-- AlimaCare migration 010: patient self-service
--
--   * "3 people ahead" heads-up alert (push + SMS flags)
--   * "I'm here" / "running late" signal from the ticket page
--   * learned wait time (average real consultation length per department)
--   * cancel a waiting ticket from the ticket page
--   * look up / cancel / reschedule a booked appointment
--   * appointment reminders (day before, one hour before)
--   * post-visit feedback rating
--
-- Anonymous patients never touch tables directly: every change goes through a
-- SECURITY DEFINER function that checks the ticket first.
--   - Ticket changes need the ticket's UUID (the unguessable id in the status
--     page URL), not the readable AC-... id.
--   - Appointment changes need the APT-... reference AND the mobile number the
--     appointment was booked with.
--
-- Run after 001-009. Idempotent.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Columns
-- ----------------------------------------------------------------------------
alter table public.patients
  add column if not exists presence_signal text,
  add column if not exists presence_at timestamptz,
  add column if not exists sms_soon_sent_at timestamptz;

do $$
begin
  alter table public.patients
    add constraint patients_presence_signal_values
      check (presence_signal is null
             or presence_signal in ('ARRIVED', 'RUNNING_LATE'));
exception
  when duplicate_object then null;
end $$;

alter table public.push_subscriptions
  add column if not exists sent_soon boolean not null default false;

alter table public.appointments
  add column if not exists reminder_day_sent_at timestamptz,
  add column if not exists reminder_hour_sent_at timestamptz;

-- ----------------------------------------------------------------------------
-- 2. Feedback
-- ----------------------------------------------------------------------------
create table if not exists public.visit_feedback (
  id uuid primary key default gen_random_uuid(),
  patient_uuid uuid not null unique
    references public.patients (id) on delete cascade,
  department text,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists visit_feedback_created_idx
  on public.visit_feedback (created_at desc);

alter table public.visit_feedback enable row level security;
revoke all on public.visit_feedback from anon, authenticated;
grant select on public.visit_feedback to authenticated;
grant select, insert, update, delete on public.visit_feedback to service_role;

drop policy if exists visit_feedback_select_staff on public.visit_feedback;
create policy visit_feedback_select_staff on public.visit_feedback
  for select to authenticated
  using (public.is_staff());

-- ----------------------------------------------------------------------------
-- 3. Push subscriptions: also reset the new "soon" flag on re-subscribe
-- ----------------------------------------------------------------------------
create or replace function public.save_push_subscription(
  p_ref text,
  p_endpoint text,
  p_p256dh text,
  p_auth text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v public.patients;
begin
  if p_ref is null or length(p_ref) > 64 then
    return false;
  end if;

  if p_ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into v from public.patients where id = p_ref::uuid;
  else
    select * into v from public.patients where patient_id = p_ref;
  end if;

  if not found
     or v.status in ('COMPLETED', 'CANCELLED', 'NO_SHOW', 'ARCHIVED') then
    return false;
  end if;

  insert into public.push_subscriptions (patient_uuid, endpoint, p256dh, auth)
  values (v.id, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set patient_uuid = excluded.patient_uuid,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        sent_soon = false,
        sent_next = false,
        sent_called = false;

  return true;
end;
$$;

revoke all on function public.save_push_subscription(text, text, text, text) from public;
grant execute on function public.save_push_subscription(text, text, text, text)
  to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 4. Ticket status: learned wait time, presence signal, feedback flag
--
-- avg_service_minutes is the average real consultation length for the ticket's
-- department over the last 14 days (latest 50 visits, 3-60 min each). It is
-- null until at least 5 visits exist, and the app then falls back to its
-- default estimate.
-- ----------------------------------------------------------------------------
create or replace function public.get_ticket_status(p_ref text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v public.patients;
  v_ahead integer;
  v_avg numeric;
  v_samples integer;
begin
  if p_ref is null or length(p_ref) > 64 then
    return null;
  end if;

  if p_ref ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into v from public.patients where id = p_ref::uuid;
  else
    select * into v from public.patients where patient_id = p_ref;
  end if;

  if not found then
    return null;
  end if;

  if v.status in ('COMPLETED', 'CANCELLED', 'NO_SHOW', 'ARCHIVED') then
    v_ahead := null;
  elsif v.status in ('CALLED', 'ONGOING') then
    v_ahead := 0;
  elsif v.queue_date is not null and v.department is not null then
    select count(*)::integer into v_ahead
    from public.patients o
    where o.queue_date = v.queue_date
      and o.department = v.department
      and o.registration_datetime < v.registration_datetime
      and o.status in ('PENDING_RECEPTION', 'APPROVED', 'WAITING');
  end if;

  if v.department is not null then
    select avg(m), count(*)::integer
      into v_avg, v_samples
    from (
      select extract(epoch from (p.completed_time - p.consultation_start_time)) / 60.0 as m
      from public.patients p
      where p.department = v.department
        and p.status = 'COMPLETED'
        and p.consultation_start_time is not null
        and p.completed_time > p.consultation_start_time
        and p.completed_time > now() - interval '14 days'
      order by p.completed_time desc
      limit 50
    ) recent
    where m between 3 and 60;
  end if;

  return jsonb_build_object(
    'patient_id', v.patient_id,
    'full_name', v.full_name,
    'status', v.status,
    'visit_purpose', v.visit_purpose,
    'department', v.department,
    'priority_lane', v.priority_lane,
    'priority_verification', v.priority_verification,
    'queue_number', v.queue_number,
    'assigned_room', v.assigned_room,
    'estimated_wait_minutes', v.estimated_wait_minutes,
    'assigned_doctor', v.assigned_doctor,
    'completed_time', v.completed_time,
    'patients_ahead', v_ahead,
    'avg_service_minutes',
      case when coalesce(v_samples, 0) >= 5 then round(v_avg)::integer end,
    'presence_signal', v.presence_signal,
    'has_feedback', exists (
      select 1 from public.visit_feedback f where f.patient_uuid = v.id
    )
  );
end;
$$;

revoke all on function public.get_ticket_status(text) from public;
grant execute on function public.get_ticket_status(text) to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. "I'm here" / "running late"
-- ----------------------------------------------------------------------------
create or replace function public.set_ticket_presence(p_ref text, p_signal text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if p_ref is null
     or p_ref !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or p_signal not in ('ARRIVED', 'RUNNING_LATE') then
    return false;
  end if;

  update public.patients
     set presence_signal = p_signal,
         presence_at = now()
   where id = p_ref::uuid
     and status in ('PENDING_RECEPTION', 'APPROVED', 'WAITING', 'CALLED');

  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

revoke all on function public.set_ticket_presence(text, text) from public;
grant execute on function public.set_ticket_presence(text, text)
  to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 6. Cancel a ticket that has not been called yet
-- ----------------------------------------------------------------------------
create or replace function public.cancel_ticket(p_ref text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if p_ref is null
     or p_ref !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  update public.patients
     set status = 'CANCELLED',
         completed_time = now()
   where id = p_ref::uuid
     and status in ('PENDING_RECEPTION', 'APPROVED', 'WAITING');

  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

revoke all on function public.cancel_ticket(text) from public;
grant execute on function public.cancel_ticket(text)
  to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. Feedback after a completed visit (one rating per visit)
-- ----------------------------------------------------------------------------
create or replace function public.submit_feedback(
  p_ref text,
  p_rating integer,
  p_comment text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v public.patients;
  v_count integer;
begin
  if p_ref is null
     or p_ref !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or p_rating is null
     or p_rating not between 1 and 5
     or char_length(coalesce(p_comment, '')) > 500 then
    return false;
  end if;

  select * into v from public.patients where id = p_ref::uuid;

  if not found or v.status <> 'COMPLETED' then
    return false;
  end if;

  insert into public.visit_feedback (patient_uuid, department, rating, comment)
  values (v.id, v.department, p_rating, nullif(btrim(p_comment), ''))
  on conflict (patient_uuid) do nothing;

  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

revoke all on function public.submit_feedback(text, integer, text) from public;
grant execute on function public.submit_feedback(text, integer, text)
  to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 8. Appointments: look up, cancel, reschedule
--
-- The caller must give the APT-... reference and the mobile number used when
-- booking (last 10 digits compared), so a guessed reference alone is useless.
-- ----------------------------------------------------------------------------
create or replace function public.find_own_appointment(
  p_ref text,
  p_phone text
)
returns public.appointments
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v public.appointments;
  v_phone text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10);
begin
  if p_ref is null or p_ref !~ '^APT-[0-9]{6,}$' or length(v_phone) < 7 then
    return null;
  end if;

  select * into v from public.appointments where reference = p_ref;

  if not found
     or right(regexp_replace(v.contact_number, '[^0-9]', '', 'g'), 10) <> v_phone then
    return null;
  end if;

  return v;
end;
$$;

revoke all on function public.find_own_appointment(text, text) from public, anon, authenticated;
grant execute on function public.find_own_appointment(text, text) to service_role;

create or replace function public.appointment_json(v public.appointments)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'id', v.id,
    'reference', v.reference,
    'fullName', v.full_name,
    'doctorId', v.doctor_id,
    'doctorName', v.doctor_name,
    'department', v.department,
    'room', v.room,
    'date', v.scheduled_date,
    'time', v.scheduled_time,
    'status', v.status,
    'priorityLane', v.priority_lane,
    'paymentType', v.payment_type,
    'createdAt', v.created_at
  );
$$;

revoke all on function public.appointment_json(public.appointments) from public, anon, authenticated;
grant execute on function public.appointment_json(public.appointments) to anon, authenticated, service_role;

create or replace function public.lookup_appointment(p_ref text, p_phone text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v public.appointments;
begin
  v := public.find_own_appointment(p_ref, p_phone);
  if v.id is null then
    return null;
  end if;
  return public.appointment_json(v);
end;
$$;

create or replace function public.cancel_own_appointment(p_ref text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v public.appointments;
begin
  v := public.find_own_appointment(p_ref, p_phone);

  if v.id is null then
    raise exception 'We could not find that appointment.';
  end if;

  if v.status not in ('BOOKED', 'CONFIRMED') then
    raise exception 'This appointment can no longer be cancelled.';
  end if;

  if (v.scheduled_date + v.scheduled_time) <= timezone('Asia/Manila', now()) then
    raise exception 'This appointment has already started.';
  end if;

  update public.appointments set status = 'CANCELLED'
   where id = v.id
   returning * into v;

  return public.appointment_json(v);
end;
$$;

create or replace function public.reschedule_own_appointment(
  p_ref text,
  p_phone text,
  p_date date,
  p_time time
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v public.appointments;
begin
  v := public.find_own_appointment(p_ref, p_phone);

  if v.id is null then
    raise exception 'We could not find that appointment.';
  end if;

  if v.status not in ('BOOKED', 'CONFIRMED') then
    raise exception 'This appointment can no longer be changed.';
  end if;

  if (v.scheduled_date + v.scheduled_time) <= timezone('Asia/Manila', now()) then
    raise exception 'This appointment has already started.';
  end if;

  if not exists (
    select 1
    from public.appointment_slots(v.doctor_id, 7) s
    where s.slot_date = p_date and s.slot_start = p_time
  ) then
    raise exception 'That time slot is no longer available. Please choose another.';
  end if;

  begin
    update public.appointments
       set scheduled_date = p_date,
           scheduled_time = p_time,
           reminder_day_sent_at = null,
           reminder_hour_sent_at = null
     where id = v.id
     returning * into v;
  exception
    when unique_violation then
      raise exception 'That time slot was just taken. Please choose another.';
  end;

  return public.appointment_json(v);
end;
$$;

revoke all on function public.lookup_appointment(text, text) from public;
revoke all on function public.cancel_own_appointment(text, text) from public;
revoke all on function public.reschedule_own_appointment(text, text, date, time) from public;
grant execute on function public.lookup_appointment(text, text)
  to anon, authenticated, service_role;
grant execute on function public.cancel_own_appointment(text, text)
  to anon, authenticated, service_role;
grant execute on function public.reschedule_own_appointment(text, text, date, time)
  to anon, authenticated, service_role;

commit;
